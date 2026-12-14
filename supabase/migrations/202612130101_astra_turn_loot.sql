-- Keep the level, loot ledger, inventory and both automatic save points in
-- the same transaction. Keep all existing RPC and claim/timeline validation.
begin;

alter function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) rename to rpg_runtime_before_atomic_documents;

create function public.rpg_runtime(p_owner_id uuid, p_campaign_id uuid, p_action text,
  p_payload jsonb default '{}', p_timeline jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare docs jsonb := p_payload#>'{packet,documents}'; result jsonb; op text; replay boolean; saved jsonb;
begin
  if p_action is distinct from 'commit' or docs is null then
    return public.rpg_runtime_before_atomic_documents(p_owner_id,p_campaign_id,p_action,p_payload,p_timeline);
  end if;
  if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
    then raise exception 'rpg_forbidden' using errcode='42501'; end if;
  perform rpg_private.fields(docs,'{}',array['dungeon','loot']);
  op := p_payload->>'operationId';
  perform rpg_private.assert(jsonb_typeof(p_payload#>'{packet,dmLoop}')='object' and op is not null);
  perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
  if not found then raise exception 'rpg_not_found'; end if;
  select exists(select 1 from rpg_private.turns t where t.campaign_id=p_campaign_id
    and t.id=op::uuid and t.status='committed') into replay;
  -- The ordinary packet remains byte-for-byte compatible with the existing
  -- commit event. A replay is checked there and can never write new documents.
  result := public.rpg_runtime_before_atomic_documents(
    p_owner_id,p_campaign_id,p_action,p_payload #- '{packet,documents}',p_timeline);
  if replay or result->>'status' is distinct from 'committed' then return result; end if;
  if docs ? 'dungeon' then
    perform rpg_private.assert(docs#>>'{dungeon,operationId}'=op);
    saved := public.rpg_dungeon(p_owner_id,p_campaign_id,'turn.save',docs->'dungeon');
    if saved->>'replayed' is distinct from 'false' then raise exception 'rpg_conflict'; end if;
  end if;
  if docs ? 'loot' then
    perform rpg_private.assert(docs#>>'{loot,operationId}'=op);
    saved := public.rpg_loot(p_owner_id,p_campaign_id,'save',docs->'loot');
    if saved->>'replayed' is distinct from 'false' then raise exception 'rpg_conflict'; end if;
  end if;
  return result;
end $$;

-- The seed idempotency keys reflect the restored branch's scopes. Loading a
-- pre-seed save must permit the very same settlement to be seeded once again.
-- Recreate the guard when switching back to a branch with that scope.
alter function rpg_private.loot_restore(uuid,uuid) rename to loot_restore_before_atomic_documents;
create function rpg_private.loot_restore(cid uuid,mid uuid) returns void
language plpgsql set search_path='' as $$
begin
  perform rpg_private.loot_restore_before_atomic_documents(cid,mid);
  delete from rpg_private.loot_operations where campaign_id=cid and operation_id like 'loot-seed:%';
  insert into rpg_private.loot_operations(campaign_id,operation_id,revision)
    select cid, left('loot-seed:' || (s.value->>'key'),200), l.revision
    from rpg_private.loot_ledgers l cross join lateral jsonb_array_elements(l.ledger->'scopes') s
    where l.campaign_id=cid and length(s.value->>'key')>0
    on conflict (campaign_id,operation_id) do nothing;
end $$;

-- A seed can finish after a load, even when both branches have no ledger.
-- Check the originating timeline under the same campaign lock as the write.
create function public.rpg_loot_seed(p_owner_id uuid, p_campaign_id uuid, p_payload jsonb, p_timeline jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare saved jsonb; op text := p_payload->>'operationId';
begin
  if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
    then raise exception 'rpg_forbidden' using errcode='42501'; end if;
  perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
  if not found then raise exception 'rpg_not_found'; end if;
  perform rpg_private.assert(op like 'loot-seed:%' and p_timeline is not null);
  perform rpg_private.timeline_assert(p_campaign_id,p_timeline);
  -- A branch restored before this migration may still have an abandoned
  -- seed key. Repair that single guard without touching any other operation.
  delete from rpg_private.loot_operations o where o.campaign_id=p_campaign_id and o.operation_id=op
    and not exists(select 1 from rpg_private.loot_ledgers l
      cross join lateral jsonb_array_elements(l.ledger->'scopes') s
      where l.campaign_id=p_campaign_id and left('loot-seed:' || (s.value->>'key'),200)=op);
  saved := public.rpg_loot(p_owner_id,p_campaign_id,'save',p_payload);
  if not exists(select 1 from rpg_private.loot_ledgers l
    cross join lateral jsonb_array_elements(l.ledger->'scopes') s
    where l.campaign_id=p_campaign_id and left('loot-seed:' || (s.value->>'key'),200)=op)
    then raise exception 'rpg_conflict'; end if;
  return saved;
end $$;

revoke all on function public.rpg_loot_seed(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.rpg_runtime_before_atomic_documents(uuid,uuid,text,jsonb,jsonb),
  rpg_private.loot_restore_before_atomic_documents(uuid,uuid),rpg_private.loot_restore(uuid,uuid)
  from public,anon,authenticated,service_role;
revoke all on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.rpg_loot_seed(uuid,uuid,jsonb,jsonb) to service_role;
  grant execute on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) to service_role;
end if; end $$;

commit;
