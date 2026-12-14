-- A response can be lost after dm_tool writes its receipt but before the
-- caller checkpoints the batch. The next claim skips recorded calls, so the
-- accepted shadow and receipt must become durable in the same transaction.
begin;

alter function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) rename to rpg_runtime_before_tool_checkpoint;

create function public.rpg_runtime(p_owner_id uuid, p_campaign_id uuid, p_action text,
  p_payload jsonb default '{}', p_timeline jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  patch jsonb := p_payload->'afterTool';
  answer jsonb;
  op uuid;
  previous jsonb;
  next_loop jsonb;
begin
  if p_action is distinct from 'dm_tool' or patch is null then
    return public.rpg_runtime_before_tool_checkpoint(p_owner_id,p_campaign_id,p_action,p_payload,p_timeline);
  end if;

  if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
    then raise exception 'rpg_forbidden' using errcode='42501'; end if;
  perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
  if not found then raise exception 'rpg_not_found'; end if;
  perform rpg_private.timeline_assert(p_campaign_id,p_timeline);
  op := (p_payload->>'operationId')::uuid;
  select t.checkpoint->'dmLoop' into previous from rpg_private.turns t
    where t.campaign_id=p_campaign_id and t.id=op for update;

  -- The existing path verifies the lease, revision, receipt position and die.
  -- It alone owns the receipt and checks arrays. Never replay the shadow of
  -- an old response over a newer position in this batch.
  answer := public.rpg_runtime_before_tool_checkpoint(p_owner_id,p_campaign_id,p_action,p_payload-'afterTool',p_timeline);
  if (p_payload->>'position')::integer < jsonb_array_length(previous->'receipts') then return answer; end if;

  perform rpg_private.fields(patch,array['shadow','meta','diagnostics','pin']);
  perform rpg_private.assert(jsonb_typeof(patch->'shadow')='object'
    and jsonb_typeof(patch#>'{shadow,changes}')='array'
    and jsonb_typeof(patch#>'{shadow,privatePatches}')='array'
    and jsonb_typeof(patch->'diagnostics')='array'
    and jsonb_typeof(patch->'meta') in ('null','object')
    and jsonb_typeof(patch->'pin')='object'
    and (previous->'pin'='null'::jsonb or previous->'pin'=patch->'pin'));
  select (t.checkpoint->'dmLoop') || patch into next_loop from rpg_private.turns t
    where t.campaign_id=p_campaign_id and t.id=op;
  perform rpg_private.assert(octet_length(next_loop::text)<=1500000);
  update rpg_private.turns set checkpoint=jsonb_set(checkpoint,'{dmLoop}',next_loop)
    where campaign_id=p_campaign_id and id=op;
  return answer;
end $$;

revoke all on function public.rpg_runtime_before_tool_checkpoint(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) to service_role;
end if; end $$;
commit;
