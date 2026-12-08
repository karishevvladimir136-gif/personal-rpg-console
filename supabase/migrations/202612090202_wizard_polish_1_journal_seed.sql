-- WIZARD_POLISH_1 item 12 (docs/stages/WIZARD_POLISH_1.md; PLAY_2_FIX_LIST D «Journal seed at the opening»). Additive.
-- The approved opening is not a turn, and the journal is written only by turns: the owner's first Journal page was empty
-- while the hero carried two hooks and the opening named two unresolved things. After the opening's approval the server
-- asks one Haiku call (TypeScript, src/lib/server/journal-seed.ts) and writes its answer here, in one transaction:
--   * the entries as journal records — one open quest (the adventure's premise) and the leads as open threads — marked
--     detail.seed = 'opening', dated to the current session;
--   * each entry pinned for the DM with its quest as the source (the journal shows «Unpin» on each; the owner unpins).
-- Once per campaign (a repeated request, a second approval: nothing changes), on the timeline the seed was read from.
-- The existing rpg_bootstrap is renamed and wrapped; every other action delegates unchanged.
begin;

alter function public.rpg_bootstrap(uuid,uuid,text,jsonb)
  rename to rpg_bootstrap_before_journal_seed;

create function public.rpg_bootstrap(p_owner_id uuid,p_campaign_id uuid,
  p_action text,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.rpg_campaigns%rowtype; entry jsonb; qid uuid; sid uuid; ids jsonb:='[]'::jsonb; pins jsonb:='[]'::jsonb;
  title_value text; text_value text; begin
  if p_action<>'opening.journal' then
    return public.rpg_bootstrap_before_journal_seed(p_owner_id,p_campaign_id,p_action,p_payload);
  end if;
  if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id) then
    raise exception 'rpg_forbidden' using errcode='42501';
  end if;
  select * into c from public.rpg_campaigns where id=p_campaign_id for update;
  if not found then raise exception 'rpg_not_found'; end if;
  perform rpg_private.assert(jsonb_typeof(p_payload)='object');
  perform rpg_private.fields(p_payload,array['requestId','timeline','entries']);
  perform rpg_private.assert((p_payload->>'requestId')::uuid is not null);
  -- the seed was read on this timeline; a restore in between refuses it
  perform rpg_private.timeline_assert(p_campaign_id,p_payload->'timeline',true);
  -- once per campaign
  if exists(select 1 from public.rpg_quests where campaign_id=p_campaign_id and detail->>'seed'='opening') then
    return jsonb_build_object('requestId',p_payload->'requestId','created',0,'questIds','[]'::jsonb,'skipped',true);
  end if;
  perform rpg_private.assert(jsonb_typeof(p_payload->'entries')='array' and jsonb_array_length(p_payload->'entries') between 1 and 8);
  perform rpg_private.assert(jsonb_array_length(c.pinned_facts)+jsonb_array_length(p_payload->'entries')<=40);
  select current_session_id into sid from public.rpg_public_state where campaign_id=p_campaign_id;
  for entry in select x.value from jsonb_array_elements(p_payload->'entries') with ordinality x(value,ordinality) order by x.ordinality loop
    perform rpg_private.fields(entry,array['title','description','kind']);
    perform rpg_private.assert(jsonb_typeof(entry->'title')='string' and jsonb_typeof(entry->'description')='string'
      and entry->>'kind' in ('quest','thread'));
    title_value:=btrim(entry->>'title'); text_value:=btrim(entry->>'description');
    perform rpg_private.assert(length(title_value) between 1 and 200 and length(text_value)<=2000);
    qid:=gen_random_uuid();
    insert into public.rpg_quests(id,campaign_id,title,description,status,revision,kind,detail)
      values(qid,p_campaign_id,title_value,text_value,'open',1,entry->>'kind',
        jsonb_build_object('seed','opening','sinceSessionId',sid));
    pins:=pins||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),
      'text',left(case when text_value='' then title_value else title_value||': '||text_value end,300),
      'source',jsonb_build_object('kind','quest','id',qid),'at',now()));
    ids:=ids||jsonb_build_array(qid);
  end loop;
  update public.rpg_campaigns set pinned_facts=pinned_facts||pins,revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('requestId',p_payload->'requestId','created',jsonb_array_length(ids),'questIds',ids,'skipped',false);
end $$;

revoke all on function public.rpg_bootstrap_before_journal_seed(uuid,uuid,text,jsonb)
  from public,anon,authenticated,service_role;
revoke all on function public.rpg_bootstrap(uuid,uuid,text,jsonb)
  from public,anon,authenticated;
grant execute on function public.rpg_bootstrap(uuid,uuid,text,jsonb)
  to service_role;
commit;
