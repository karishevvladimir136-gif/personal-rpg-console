-- LOOT_1 (docs/stages/LOOT_1.md): the loot ledger — one record a campaign of every thing seeded ahead (a level's or a
-- settlement's slots, a foe's gear) or found, with its rarity on the system's ladder, its line, its story fragments, where
-- it lies, who holds it, and the running count against the tier's budget (DMG 2024, Magic Items Awarded by Level). The
-- whole document is DM-private: a found thing reaches the player only as the inventory item it becomes when taken (an
-- rpg_items row, which every snapshot carries). One JSON document checked in TypeScript (src/lib/loot); versions are
-- history, append-only. Saved from a turn's replayed receipts after its commit, or by a seeding call, once per operation.
-- Additive only.
begin;

create table rpg_private.loot_ledgers (
  campaign_id uuid primary key references public.rpg_campaigns(id),
  revision integer not null check (revision > 0),
  ledger jsonb not null check (jsonb_typeof(ledger) = 'object' and jsonb_typeof(ledger->'things') = 'array'),
  updated_at timestamptz not null default now()
);
alter table rpg_private.loot_ledgers enable row level security;
revoke all on rpg_private.loot_ledgers from public, anon, authenticated;

create table rpg_private.loot_ledger_versions (
  id bigserial primary key,
  campaign_id uuid not null references public.rpg_campaigns(id),
  revision integer not null check (revision > 0),
  ledger jsonb not null check (jsonb_typeof(ledger) = 'object'),
  operation_id text not null check (length(operation_id) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (campaign_id, revision)
);
alter table rpg_private.loot_ledger_versions enable row level security;
revoke all on rpg_private.loot_ledger_versions from public, anon, authenticated;

create function rpg_private.loot_version_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'rpg_conflict'; end $$;
create trigger loot_ledger_version_immutable before update or delete on rpg_private.loot_ledger_versions
  for each row execute function rpg_private.loot_version_immutable();

-- One save per operation (a turn's, or a seeding's `loot-seed:<scope>`): a replay writes nothing.
create table rpg_private.loot_operations (
  campaign_id uuid not null references public.rpg_campaigns(id),
  operation_id text not null check (length(operation_id) between 1 and 200),
  revision integer not null check (revision > 0),
  created_at timestamptz not null default now(),
  primary key (campaign_id, operation_id)
);
alter table rpg_private.loot_operations enable row level security;
revoke all on rpg_private.loot_operations from public, anon, authenticated;

create function public.rpg_loot(p_owner_id uuid, p_campaign_id uuid, p_action text, p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 cur integer; expected integer; nextrev integer; doc jsonb; op text;
begin
 if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
   then raise exception 'rpg_forbidden' using errcode='42501'; end if;
 perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
 if not found then raise exception 'rpg_not_found'; end if;

 if p_action='read' then
  perform rpg_private.fields(p_payload,'{}');
  return coalesce((select jsonb_build_object('campaignId',p_campaign_id,'revision',x.revision,'ledger',x.ledger)
    from rpg_private.loot_ledgers x where x.campaign_id=p_campaign_id),
   jsonb_build_object('campaignId',p_campaign_id,'revision',null,'ledger',null));
 end if;

 if p_action='save' then
  perform rpg_private.fields(p_payload,array['operationId','expectedRevision','ledger']);
  op:=p_payload->>'operationId'; doc:=p_payload->'ledger';
  perform rpg_private.assert(jsonb_typeof(p_payload->'operationId')='string' and length(op) between 1 and 200
   and jsonb_typeof(doc)='object' and jsonb_typeof(doc->'things')='array' and jsonb_array_length(doc->'things')<=400
   and jsonb_typeof(p_payload->'expectedRevision') in ('number','null') and length(doc::text)<=600000);
  if exists(select 1 from rpg_private.loot_operations o where o.campaign_id=p_campaign_id and o.operation_id=op) then
   return jsonb_build_object('operationId',op,'replayed',true);
  end if;
  select x.revision into cur from rpg_private.loot_ledgers x where x.campaign_id=p_campaign_id for update;
  expected:=(p_payload->>'expectedRevision')::integer;
  if (cur is null and expected is not null) or (cur is not null and (expected is null or cur<>expected)) then raise exception 'rpg_conflict'; end if;
  nextrev:=coalesce(cur,0)+1;
  insert into rpg_private.loot_ledgers(campaign_id,revision,ledger) values(p_campaign_id,nextrev,doc)
   on conflict (campaign_id) do update set revision=excluded.revision,ledger=excluded.ledger,updated_at=now();
  insert into rpg_private.loot_ledger_versions(campaign_id,revision,ledger,operation_id) values(p_campaign_id,nextrev,doc,op);
  insert into rpg_private.loot_operations(campaign_id,operation_id,revision) values(p_campaign_id,op,nextrev);
  return jsonb_build_object('operationId',op,'replayed',false,'revision',nextrev);
 end if;

 raise exception 'rpg_validation' using errcode='22023';
end $$;

revoke all on function rpg_private.loot_version_immutable() from public,anon,authenticated;
revoke all on function public.rpg_loot(uuid,uuid,text,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant execute on function public.rpg_loot(uuid,uuid,text,jsonb) to service_role;
end if; end $$;
commit;
