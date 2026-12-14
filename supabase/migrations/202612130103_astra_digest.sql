-- A session digest is one publication. Reuse the dossier validators inside a single
-- transaction. The model runs between two RPCs and never holds a database lock.
begin;

create unique index dossier_digest_once_per_timeline on rpg_private.dossier_receipts
  (campaign_id, (payload->>'sessionId'), (payload#>>'{timeline,timelineId}'), (payload#>>'{timeline,epoch}'))
  where action='digest_commit';

create function public.rpg_session_digest(
  p_owner_id uuid, p_campaign_id uuid, p_action text, p_payload jsonb, p_timeline jsonb default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  sid uuid; rid uuid; bound jsonb; basis text; fingerprint text; prior jsonb;
  campaign_revision integer; session_revision integer; dm_revision integer;
  runtime_revision integer; minutes integer; scenes jsonb; batch jsonb; op text;
begin
  if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
    then raise exception 'rpg_forbidden' using errcode='42501'; end if;
  select revision into campaign_revision from public.rpg_campaigns where id=p_campaign_id for update;
  if not found then raise exception 'rpg_not_found'; end if;
  bound := rpg_private.timeline_fence(p_campaign_id);
  if p_action='source' then
    perform rpg_private.fields(p_payload,array['sessionId']);
  elsif p_action='commit' then
    perform rpg_private.fields(p_payload,array['requestId','sessionId','basis','notes','recap','title','notebook','plans'],
      array['playerLikes','stinger','ending']);
    if p_timeline is null or p_timeline is distinct from bound then raise exception 'rpg_conflict'; end if;
    perform rpg_private.timeline_assert(p_campaign_id,p_timeline);
    rid := (p_payload->>'requestId')::uuid;
    perform rpg_private.assert(rid is not null);
    fingerprint := encode(sha256(convert_to((p_payload-'requestId')::text,'UTF8')),'hex');
  else
    raise exception 'rpg_validation' using errcode='22023';
  end if;

  sid := (p_payload->>'sessionId')::uuid;
  select revision into session_revision from public.rpg_sessions where campaign_id=p_campaign_id and id=sid for update;
  if not found then raise exception 'rpg_not_found'; end if;
  select payload into prior from rpg_private.dossier_receipts
    where campaign_id=p_campaign_id and action='digest_commit' and payload->>'sessionId'=sid::text
      and payload#>>'{timeline,timelineId}'=bound->>'timelineId' and payload#>>'{timeline,epoch}'=bound->>'epoch';
  if found then
    if p_action='source' then return jsonb_build_object('alreadyCommitted',true); end if;
    if prior->>'hash' is distinct from fingerprint then raise exception 'rpg_conflict'; end if;
    return jsonb_build_object('replayed',true);
  end if;

  -- Include changes to the notebook, deadlines and scene edits even when no turn was played.
  select revision,world_minutes into runtime_revision,minutes from rpg_private.runtime_state where campaign_id=p_campaign_id for update;
  select revision into dm_revision from rpg_private.dm_state where campaign_id=p_campaign_id for update;
  select jsonb_agg(jsonb_build_array(id,revision) order by id) into scenes from public.rpg_scenes
    where campaign_id=p_campaign_id and session_id=sid;
  basis := encode(sha256(convert_to(jsonb_build_array(p_campaign_id,bound,sid,campaign_revision,session_revision,
    runtime_revision,minutes,dm_revision,scenes)::text,'UTF8')),'hex');
  if p_action='source' then
    return jsonb_build_object('alreadyCommitted',false,'basis',basis,
      'source',public.rpg_dossier(p_owner_id,p_campaign_id,'source','{}'::jsonb,null));
  end if;
  if p_payload->>'basis' is distinct from basis then raise exception 'rpg_conflict'; end if;
  perform rpg_private.fields(p_payload->'notes',array['set','remove']);
  perform rpg_private.assert(jsonb_typeof(p_payload#>'{notes,set}')='array' and jsonb_typeof(p_payload#>'{notes,remove}')='array');

  perform public.rpg_dossier(p_owner_id,p_campaign_id,'digest',
    (p_payload-array['basis','notes'])||jsonb_build_object('requestId',gen_random_uuid()),bound);
  -- Folds may cover more notes than the 80 edits allowed per private_notes call.
  -- Remove first, then set. Any rejected batch rolls the recap and every previous batch back.
  foreach op in array array['remove','set'] loop
    for batch in
      select jsonb_agg(e.item order by e.i) from jsonb_array_elements(p_payload->'notes'->op) with ordinality as e(item,i)
        group by (e.i-1)/80 order by (e.i-1)/80
    loop
      perform public.rpg_dossier(p_owner_id,p_campaign_id,'private_notes',
        jsonb_build_object('requestId',gen_random_uuid(),'remove','[]'::jsonb,'set','[]'::jsonb)||jsonb_build_object(op,batch),bound);
    end loop;
  end loop;
  insert into rpg_private.dossier_receipts(request_id,owner_id,campaign_id,action,payload)
    values(rid,p_owner_id,p_campaign_id,'digest_commit',jsonb_build_object('sessionId',sid,'timeline',bound,'hash',fingerprint));
  return jsonb_build_object('replayed',false);
end $$;

revoke all on function public.rpg_session_digest(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.rpg_session_digest(uuid,uuid,text,jsonb,jsonb) to service_role;
  end if;
end $$;
commit;
