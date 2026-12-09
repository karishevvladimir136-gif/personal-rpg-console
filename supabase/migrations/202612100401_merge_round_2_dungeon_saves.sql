-- MERGE_ROUND_2 decision 13 (docs/stages/MERGE_ROUND_2.md): saves and timelines carry the dungeon state — DUNGEON_1's
-- first known limit. A save point's manifest now names, per dungeon level, the level version and the exploration
-- version (the fog, the doors as last seen, where the walkers stand) it stood at; the level the party is on is the
-- public state's current place, which every save already holds. Loading a save (or switching to a timeline) writes
-- those versions back as the current rows, so a load in a mine restores its fog; a save made before the dungeon (or
-- before this migration) loads with no dungeon state. Nothing is copied: the manifest points into the append-only
-- level versions (202612090231) and into a new append-only history of explorations. A restore is itself recorded as
-- new versions ('restore:<manifest>'), so history only grows and a turn that read the old rows conflicts.
-- Also fixes the load itself: since 202612090231 a load failed outright in a campaign with a level (the level rows
-- block the restore's delete of the place records). Additive only: new tables, functions and triggers; rpg_dungeon's
-- next revision is taken past the level's history (patched in place); timeline_capture and timeline_activate are
-- wrapped (renamed, as production_wave1 and world_lab_d1 did). Applying it changes or removes no row.
begin;

-- 1. The explorations' history, as the levels': one append-only version per stored revision.
create table rpg_private.dungeon_exploration_versions (
  id bigserial primary key,
  campaign_id uuid not null references public.rpg_campaigns(id),
  location_id uuid not null,
  revision integer not null check (revision > 0),
  exploration jsonb not null check (jsonb_typeof(exploration) = 'object'),
  operation_id text not null check (length(operation_id) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (campaign_id, location_id, revision)
);
alter table rpg_private.dungeon_exploration_versions enable row level security;
revoke all on rpg_private.dungeon_exploration_versions from public, anon, authenticated;
create trigger dungeon_exploration_version_immutable before update or delete on rpg_private.dungeon_exploration_versions
  for each row execute function rpg_private.dungeon_version_immutable();
insert into rpg_private.dungeon_exploration_versions(campaign_id, location_id, revision, exploration, operation_id)
  select campaign_id, location_id, revision, exploration, 'merge-round-2-backfill' from rpg_private.dungeon_explorations;

-- 2. What a save carries of the dungeon: per level of the manifest, the versions it stood at. A manifest with no row
-- here carries no dungeon. operation_id: the turn whose dungeon save completed this capture (its per-turn autosave).
create table rpg_private.dungeon_manifest_levels (
  campaign_id uuid not null,
  manifest_id uuid not null,
  location_id uuid not null,
  level_version_id bigint not null references rpg_private.dungeon_level_versions(id),
  exploration_version_id bigint references rpg_private.dungeon_exploration_versions(id),
  operation_id text check (operation_id is null or length(operation_id) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (campaign_id, manifest_id, location_id),
  foreign key (campaign_id, manifest_id) references rpg_private.timeline_manifests(campaign_id, id)
);
alter table rpg_private.dungeon_manifest_levels enable row level security;
revoke all on rpg_private.dungeon_manifest_levels from public, anon, authenticated;

-- Every current row has its version (rpg_dungeon writes the level's; this writes the exploration's after each turn
-- save, and heals any row written another way). The next revision always lies past the history (see 4).
create function rpg_private.dungeon_version_current(cid uuid, op text) returns void
language plpgsql set search_path='' as $$
begin
 insert into rpg_private.dungeon_level_versions(campaign_id, location_id, revision, level, operation_id)
  select l.campaign_id, l.location_id, l.revision, l.level, op from rpg_private.dungeon_levels l
   where l.campaign_id = cid and not exists(select 1 from rpg_private.dungeon_level_versions v
    where v.campaign_id = cid and v.location_id = l.location_id and v.revision = l.revision);
 insert into rpg_private.dungeon_exploration_versions(campaign_id, location_id, revision, exploration, operation_id)
  select e.campaign_id, e.location_id, e.revision, e.exploration, op from rpg_private.dungeon_explorations e
   where e.campaign_id = cid and not exists(select 1 from rpg_private.dungeon_exploration_versions v
    where v.campaign_id = cid and v.location_id = e.location_id and v.revision = e.revision);
end $$;

-- The capture: the campaign's current levels and explorations, as version pointers, for one manifest.
create function rpg_private.dungeon_capture(cid uuid, mid uuid, op text default null) returns void
language plpgsql set search_path='' as $$
begin
 perform rpg_private.dungeon_version_current(cid, coalesce(op, 'capture'));
 delete from rpg_private.dungeon_manifest_levels where campaign_id = cid and manifest_id = mid;
 insert into rpg_private.dungeon_manifest_levels(campaign_id, manifest_id, location_id, level_version_id, exploration_version_id, operation_id)
  select cid, mid, l.location_id, lv.id, ev.id, op
    from rpg_private.dungeon_levels l
    join rpg_private.dungeon_level_versions lv on lv.campaign_id = cid and lv.location_id = l.location_id and lv.revision = l.revision
    left join rpg_private.dungeon_explorations e on e.campaign_id = cid and e.location_id = l.location_id
    left join rpg_private.dungeon_exploration_versions ev on ev.campaign_id = cid and ev.location_id = e.location_id and ev.revision = e.revision
   where l.campaign_id = cid;
end $$;

-- The restore: the manifest's versions become the current rows, each as a new version past the history.
create function rpg_private.dungeon_restore(cid uuid, mid uuid) returns void
language plpgsql set search_path='' as $$
declare r record; nextrev integer; tag text := 'restore:' || mid::text;
begin
 delete from rpg_private.dungeon_explorations where campaign_id = cid;
 delete from rpg_private.dungeon_levels where campaign_id = cid;
 -- A turn this line has not committed (a save taken mid-turn) may run again here: its dungeon save on another line
 -- is no replay on this one. A committed turn keeps its guard (a resumed save stays a no-op).
 delete from rpg_private.dungeon_operations o where o.campaign_id = cid
  and exists(select 1 from rpg_private.turns t where t.campaign_id = cid and t.id::text = o.operation_id and t.status <> 'committed');
 for r in select m.location_id, lv.level, ev.exploration
   from rpg_private.dungeon_manifest_levels m
   join rpg_private.dungeon_level_versions lv on lv.id = m.level_version_id and lv.campaign_id = cid and lv.location_id = m.location_id
   left join rpg_private.dungeon_exploration_versions ev on ev.id = m.exploration_version_id and ev.campaign_id = cid and ev.location_id = m.location_id
  where m.campaign_id = cid and m.manifest_id = mid
    and exists(select 1 from public.rpg_locations p where p.campaign_id = cid and p.id = m.location_id)
  order by m.location_id loop
  select coalesce(max(v.revision), 0) + 1 into nextrev from rpg_private.dungeon_level_versions v where v.campaign_id = cid and v.location_id = r.location_id;
  insert into rpg_private.dungeon_levels(campaign_id, location_id, revision, level) values (cid, r.location_id, nextrev, r.level);
  insert into rpg_private.dungeon_level_versions(campaign_id, location_id, revision, level, operation_id) values (cid, r.location_id, nextrev, r.level, tag);
  if r.exploration is not null then
   select coalesce(max(v.revision), 0) + 1 into nextrev from rpg_private.dungeon_exploration_versions v where v.campaign_id = cid and v.location_id = r.location_id;
   insert into rpg_private.dungeon_explorations(campaign_id, location_id, revision, exploration) values (cid, r.location_id, nextrev, r.exploration);
   insert into rpg_private.dungeon_exploration_versions(campaign_id, location_id, revision, exploration, operation_id) values (cid, r.location_id, nextrev, r.exploration, tag);
  end if;
 end loop;
end $$;

-- 3. Every manifest the save engine captures carries the dungeon; activating one restores it. The restore deletes and
-- re-inserts the place records, so a place's current dungeon rows give way first (only inside a restore).
alter function rpg_private.timeline_capture(uuid) rename to timeline_capture_before_dungeon;
create function rpg_private.timeline_capture(cid uuid) returns uuid
language plpgsql set search_path='' as $$
declare mid uuid;
begin
 mid := rpg_private.timeline_capture_before_dungeon(cid);
 perform rpg_private.dungeon_capture(cid, mid);
 return mid;
end $$;

alter function rpg_private.timeline_activate(uuid, uuid, uuid) rename to timeline_activate_before_dungeon;
create function rpg_private.timeline_activate(cid uuid, mid uuid, target uuid) returns void
language plpgsql set search_path='' as $$
begin
 perform rpg_private.timeline_activate_before_dungeon(cid, mid, target);
 perform rpg_private.dungeon_restore(cid, mid);
end $$;

create function rpg_private.dungeon_restore_vacate() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if rpg_private.timeline_restoring(old.campaign_id) then
  delete from rpg_private.dungeon_explorations where campaign_id = old.campaign_id and location_id = old.id;
  delete from rpg_private.dungeon_levels where campaign_id = old.campaign_id and location_id = old.id;
 end if;
 return old;
end $$;
create trigger dungeon_restore_vacate before delete on public.rpg_locations
  for each row execute function rpg_private.dungeon_restore_vacate();

-- After each turn's dungeon save (it runs after the turn's commit): the explorations it wrote get their versions, and
-- the turn's own autosave on the active timeline (taken inside the commit, before this save) is completed with them.
create function rpg_private.dungeon_operation_saved() returns trigger
language plpgsql set search_path='' as $$
declare s record;
begin
 perform rpg_private.dungeon_version_current(new.campaign_id, new.operation_id);
 for s in select sp.manifest_id from rpg_private.save_points sp
   join rpg_private.timeline_campaigns tc on tc.campaign_id = sp.campaign_id and tc.active_timeline_id = sp.timeline_id
  where sp.campaign_id = new.campaign_id and sp.trigger_key = 'turn:' || new.operation_id loop
  perform rpg_private.dungeon_capture(new.campaign_id, s.manifest_id, new.operation_id);
 end loop;
 return null;
end $$;
create trigger dungeon_operation_saved after insert on rpg_private.dungeon_operations
  for each row execute function rpg_private.dungeon_operation_saved();

-- 4. rpg_dungeon: a level or exploration written anew on a place whose rows a load removed takes its next revision
-- past that place's history (the versions are unique per revision). Patched in place; nothing else changes.
do $$ declare d text; patched text; begin
 d := pg_get_functiondef('public.rpg_dungeon(uuid,uuid,text,jsonb)'::regprocedure);
 patched := replace(d, 'nextrev:=coalesce(cur,0)+1;',
  'nextrev:=greatest(coalesce(cur,0),coalesce((select max(v.revision) from rpg_private.dungeon_level_versions v where v.campaign_id=p_campaign_id and v.location_id=lid),0))+1;');
 if patched = d then raise exception 'rpg_dungeon: the level revision to patch was not found'; end if;
 d := patched;
 patched := replace(d, 'values(p_campaign_id,lid,coalesce(cur,0)+1,doc)',
  'values(p_campaign_id,lid,greatest(coalesce(cur,0),coalesce((select max(v.revision) from rpg_private.dungeon_exploration_versions v where v.campaign_id=p_campaign_id and v.location_id=lid),0))+1,doc)');
 if patched = d then raise exception 'rpg_dungeon: the exploration revision to patch was not found'; end if;
 execute patched;
end $$;

revoke all on function rpg_private.dungeon_version_current(uuid, text), rpg_private.dungeon_capture(uuid, uuid, text),
  rpg_private.dungeon_restore(uuid, uuid), rpg_private.timeline_capture(uuid), rpg_private.timeline_capture_before_dungeon(uuid),
  rpg_private.timeline_activate(uuid, uuid, uuid), rpg_private.timeline_activate_before_dungeon(uuid, uuid, uuid),
  rpg_private.dungeon_restore_vacate(), rpg_private.dungeon_operation_saved() from public, anon, authenticated;
commit;
