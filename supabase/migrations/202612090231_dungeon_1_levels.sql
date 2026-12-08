-- DUNGEON_1 (docs/stages/DUNGEON_1.md): a dungeon seen only as far as the torch reaches.
-- The records of a dungeon level and of what the party has seen of it. A level belongs to a Location
-- record (level 1 a child of the mine entrance, level 2 a child of level 1); its grid, graph, doors,
-- lights and contents are one JSON document checked in TypeScript (src/lib/live2d/dungeon). The party's
-- exploration (where the walkers stand, the cells seen and remembered, the doors as last seen) is a
-- second document per level. Saved after the turn's commit from the replayed receipts, once per
-- operation. Level versions are history: append-only. Additive only; logic lives in TypeScript.
begin;

create table rpg_private.dungeon_levels (
  campaign_id uuid not null references public.rpg_campaigns(id),
  location_id uuid not null,
  revision integer not null check (revision > 0),
  level jsonb not null check (jsonb_typeof(level) = 'object' and level->>'locationId' = location_id::text),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, location_id),
  foreign key (campaign_id, location_id) references public.rpg_locations(campaign_id, id)
);
alter table rpg_private.dungeon_levels enable row level security;
revoke all on rpg_private.dungeon_levels from public, anon, authenticated;

create table rpg_private.dungeon_level_versions (
  id bigserial primary key,
  campaign_id uuid not null references public.rpg_campaigns(id),
  location_id uuid not null,
  revision integer not null check (revision > 0),
  level jsonb not null check (jsonb_typeof(level) = 'object'),
  operation_id text not null check (length(operation_id) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (campaign_id, location_id, revision)
);
alter table rpg_private.dungeon_level_versions enable row level security;
revoke all on rpg_private.dungeon_level_versions from public, anon, authenticated;

create function rpg_private.dungeon_version_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'rpg_conflict'; end $$;
create trigger dungeon_level_version_immutable before update or delete on rpg_private.dungeon_level_versions
  for each row execute function rpg_private.dungeon_version_immutable();

create table rpg_private.dungeon_explorations (
  campaign_id uuid not null references public.rpg_campaigns(id),
  location_id uuid not null,
  revision integer not null check (revision > 0),
  exploration jsonb not null check (jsonb_typeof(exploration) = 'object' and exploration->>'locationId' = location_id::text),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, location_id),
  foreign key (campaign_id, location_id) references rpg_private.dungeon_levels(campaign_id, location_id)
);
alter table rpg_private.dungeon_explorations enable row level security;
revoke all on rpg_private.dungeon_explorations from public, anon, authenticated;

-- One save per turn operation (a resumed turn's second save is a no-op).
create table rpg_private.dungeon_operations (
  campaign_id uuid not null references public.rpg_campaigns(id),
  operation_id text not null check (length(operation_id) between 1 and 200),
  levels integer not null check (levels >= 0),
  explorations integer not null check (explorations >= 0),
  created_at timestamptz not null default now(),
  primary key (campaign_id, operation_id)
);
alter table rpg_private.dungeon_operations enable row level security;
revoke all on rpg_private.dungeon_operations from public, anon, authenticated;

create function public.rpg_dungeon(p_owner_id uuid, p_campaign_id uuid, p_action text, p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 row_ jsonb; lid uuid; cur integer; expected integer; nextrev integer; doc jsonb; op text; nl integer:=0; ne integer:=0;
begin
 if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
   then raise exception 'rpg_forbidden' using errcode='42501'; end if;
 perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
 if not found then raise exception 'rpg_not_found'; end if;

 if p_action='read' then
  perform rpg_private.fields(p_payload,'{}');
  return jsonb_build_object(
   'campaignId',p_campaign_id,
   'levels',coalesce((select jsonb_agg(jsonb_build_object('locationId',x.location_id,'revision',x.revision,'level',x.level) order by x.location_id)
     from rpg_private.dungeon_levels x where x.campaign_id=p_campaign_id),'[]'),
   'explorations',coalesce((select jsonb_agg(jsonb_build_object('locationId',x.location_id,'revision',x.revision,'exploration',x.exploration) order by x.location_id)
     from rpg_private.dungeon_explorations x where x.campaign_id=p_campaign_id),'[]'));
 end if;

 if p_action='turn.save' then
  perform rpg_private.fields(p_payload,array['operationId','levels','explorations']);
  op:=p_payload->>'operationId';
  perform rpg_private.assert(jsonb_typeof(p_payload->'operationId')='string' and length(op) between 1 and 200
   and jsonb_typeof(p_payload->'levels')='array' and jsonb_typeof(p_payload->'explorations')='array'
   and jsonb_array_length(p_payload->'levels')<=20 and jsonb_array_length(p_payload->'explorations')<=20);
  if exists(select 1 from rpg_private.dungeon_operations o where o.campaign_id=p_campaign_id and o.operation_id=op) then
   return jsonb_build_object('operationId',op,'replayed',true);
  end if;
  for row_ in select * from jsonb_array_elements(p_payload->'levels') loop
   perform rpg_private.fields(row_,array['locationId','expectedRevision','level']);
   perform rpg_private.assert(jsonb_typeof(row_->'level')='object' and jsonb_typeof(row_->'expectedRevision') in ('number','null'));
   lid:=(row_->>'locationId')::uuid; doc:=row_->'level';
   perform rpg_private.assert(doc->>'locationId'=lid::text);
   if not exists(select 1 from public.rpg_locations l where l.campaign_id=p_campaign_id and l.id=lid) then raise exception 'rpg_not_found'; end if;
   select x.revision into cur from rpg_private.dungeon_levels x where x.campaign_id=p_campaign_id and x.location_id=lid for update;
   expected:=(row_->>'expectedRevision')::integer;
   if (cur is null and expected is not null) or (cur is not null and (expected is null or cur<>expected)) then raise exception 'rpg_conflict'; end if;
   nextrev:=coalesce(cur,0)+1;
   insert into rpg_private.dungeon_levels(campaign_id,location_id,revision,level) values(p_campaign_id,lid,nextrev,doc)
    on conflict (campaign_id,location_id) do update set revision=excluded.revision,level=excluded.level,updated_at=now();
   insert into rpg_private.dungeon_level_versions(campaign_id,location_id,revision,level,operation_id) values(p_campaign_id,lid,nextrev,doc,op);
   nl:=nl+1; cur:=null;
  end loop;
  for row_ in select * from jsonb_array_elements(p_payload->'explorations') loop
   perform rpg_private.fields(row_,array['locationId','expectedRevision','exploration']);
   perform rpg_private.assert(jsonb_typeof(row_->'exploration')='object' and jsonb_typeof(row_->'expectedRevision') in ('number','null'));
   lid:=(row_->>'locationId')::uuid; doc:=row_->'exploration';
   perform rpg_private.assert(doc->>'locationId'=lid::text);
   if not exists(select 1 from rpg_private.dungeon_levels x where x.campaign_id=p_campaign_id and x.location_id=lid) then raise exception 'rpg_not_found'; end if;
   select x.revision into cur from rpg_private.dungeon_explorations x where x.campaign_id=p_campaign_id and x.location_id=lid for update;
   expected:=(row_->>'expectedRevision')::integer;
   if (cur is null and expected is not null) or (cur is not null and (expected is null or cur<>expected)) then raise exception 'rpg_conflict'; end if;
   insert into rpg_private.dungeon_explorations(campaign_id,location_id,revision,exploration) values(p_campaign_id,lid,coalesce(cur,0)+1,doc)
    on conflict (campaign_id,location_id) do update set revision=excluded.revision,exploration=excluded.exploration,updated_at=now();
   ne:=ne+1; cur:=null;
  end loop;
  insert into rpg_private.dungeon_operations(campaign_id,operation_id,levels,explorations) values(p_campaign_id,op,nl,ne);
  return jsonb_build_object('operationId',op,'replayed',false,'levels',nl,'explorations',ne);
 end if;

 raise exception 'rpg_validation' using errcode='22023';
end $$;

revoke all on function rpg_private.dungeon_version_immutable() from public,anon,authenticated;
revoke all on function public.rpg_dungeon(uuid,uuid,text,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant execute on function public.rpg_dungeon(uuid,uuid,text,jsonb) to service_role;
end if; end $$;
commit;
