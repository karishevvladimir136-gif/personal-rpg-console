-- MERGE_ROUND_3 Part 2 seam 5 (docs/stages/MERGE_ROUND_3.md; LOOT_1 «Needs the owner» 3): saves and timelines carry the
-- loot ledger, as 202612100401 made them carry the dungeon. A save point's manifest now names the ledger version it
-- stood at; loading a save (or switching to a timeline) writes that version back as the current ledger, so a thing taken
-- after the save lies where it lay again. A save made before any loot (or before this migration) loads with no ledger.
-- Nothing is copied: the manifest points into the append-only ledger versions (202612120102). A restore is itself a new
-- version ('restore:<manifest>') past the history, so history only grows and a turn that read the old ledger conflicts.
-- Also: since 202612120101 every dm-loop turn leaves a «rewind» point ('rewind:'||op) taken inside its commit, and a
-- take-back loads the point of the turn before. The dungeon's after-commit save completed only the per-turn autosave
-- ('turn:'||op), so a take-back restored the dungeon one turn stale; the loot save would have done the same. Both now
-- complete the turn's rewind point too (dungeon_operation_saved replaced in place, same body plus that key).
-- Additive only: one new table, functions and a trigger; rpg_loot's next revision is taken past the history (patched in
-- place); timeline_capture and timeline_activate are wrapped again (renamed, as 202612100401 did). Applying it changes or
-- removes no row.
begin;

-- 1. What a save carries of the loot: the ledger version it stood at. A manifest with no row here carries no ledger.
-- operation_id: the turn whose loot save completed this capture (its per-turn autosave).
create table rpg_private.loot_manifest_ledgers (
  campaign_id uuid not null,
  manifest_id uuid not null,
  ledger_version_id bigint not null references rpg_private.loot_ledger_versions(id),
  operation_id text check (operation_id is null or length(operation_id) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (campaign_id, manifest_id),
  foreign key (campaign_id, manifest_id) references rpg_private.timeline_manifests(campaign_id, id)
);
alter table rpg_private.loot_manifest_ledgers enable row level security;
revoke all on rpg_private.loot_manifest_ledgers from public, anon, authenticated;

-- The capture: the campaign's current ledger, as a version pointer, for one manifest (none: no row).
create function rpg_private.loot_capture(cid uuid, mid uuid, op text default null) returns void
language plpgsql set search_path='' as $$
begin
 delete from rpg_private.loot_manifest_ledgers where campaign_id = cid and manifest_id = mid;
 insert into rpg_private.loot_manifest_ledgers(campaign_id, manifest_id, ledger_version_id, operation_id)
  select cid, mid, v.id, op
    from rpg_private.loot_ledgers l
    join rpg_private.loot_ledger_versions v on v.campaign_id = cid and v.revision = l.revision
   where l.campaign_id = cid;
end $$;

-- The restore: the manifest's version becomes the current ledger, as a new version past the history; a manifest with no
-- ledger leaves the campaign with none.
create function rpg_private.loot_restore(cid uuid, mid uuid) returns void
language plpgsql set search_path='' as $$
declare doc jsonb; nextrev integer; tag text := 'restore:' || mid::text;
begin
 delete from rpg_private.loot_ledgers where campaign_id = cid;
 -- A turn this line has not committed (a save taken mid-turn) may run again here: its loot save on another line is no
 -- replay on this one. A committed turn keeps its guard (a resumed save stays a no-op).
 delete from rpg_private.loot_operations o where o.campaign_id = cid
  and exists(select 1 from rpg_private.turns t where t.campaign_id = cid and t.id::text = o.operation_id and t.status <> 'committed');
 select v.ledger into doc from rpg_private.loot_manifest_ledgers m
   join rpg_private.loot_ledger_versions v on v.id = m.ledger_version_id and v.campaign_id = cid
  where m.campaign_id = cid and m.manifest_id = mid;
 if doc is null then return; end if;
 select coalesce(max(v.revision), 0) + 1 into nextrev from rpg_private.loot_ledger_versions v where v.campaign_id = cid;
 insert into rpg_private.loot_ledgers(campaign_id, revision, ledger) values (cid, nextrev, doc);
 insert into rpg_private.loot_ledger_versions(campaign_id, revision, ledger, operation_id) values (cid, nextrev, doc, tag);
end $$;

-- 2. Every manifest the save engine captures carries the ledger; activating one restores it.
alter function rpg_private.timeline_capture(uuid) rename to timeline_capture_before_loot;
create function rpg_private.timeline_capture(cid uuid) returns uuid
language plpgsql set search_path='' as $$
declare mid uuid;
begin
 mid := rpg_private.timeline_capture_before_loot(cid);
 perform rpg_private.loot_capture(cid, mid);
 return mid;
end $$;

alter function rpg_private.timeline_activate(uuid, uuid, uuid) rename to timeline_activate_before_loot;
create function rpg_private.timeline_activate(cid uuid, mid uuid, target uuid) returns void
language plpgsql set search_path='' as $$
begin
 perform rpg_private.timeline_activate_before_loot(cid, mid, target);
 perform rpg_private.loot_restore(cid, mid);
end $$;

-- After each turn's loot save (it runs after the turn's commit): the turn's own autosave and its rewind point on the
-- active timeline (both taken inside the commit, before this save) are completed with the ledger it wrote.
create function rpg_private.loot_operation_saved() returns trigger
language plpgsql set search_path='' as $$
declare s record;
begin
 for s in select sp.manifest_id from rpg_private.save_points sp
   join rpg_private.timeline_campaigns tc on tc.campaign_id = sp.campaign_id and tc.active_timeline_id = sp.timeline_id
  where sp.campaign_id = new.campaign_id and sp.trigger_key in ('turn:' || new.operation_id, 'rewind:' || new.operation_id) loop
  perform rpg_private.loot_capture(new.campaign_id, s.manifest_id, new.operation_id);
 end loop;
 return null;
end $$;
create trigger loot_operation_saved after insert on rpg_private.loot_operations
  for each row execute function rpg_private.loot_operation_saved();

-- The dungeon's after-commit save completes the turn's rewind point as well (202612100401's body, plus the key).
create or replace function rpg_private.dungeon_operation_saved() returns trigger
language plpgsql set search_path='' as $$
declare s record;
begin
 perform rpg_private.dungeon_version_current(new.campaign_id, new.operation_id);
 for s in select sp.manifest_id from rpg_private.save_points sp
   join rpg_private.timeline_campaigns tc on tc.campaign_id = sp.campaign_id and tc.active_timeline_id = sp.timeline_id
  where sp.campaign_id = new.campaign_id and sp.trigger_key in ('turn:' || new.operation_id, 'rewind:' || new.operation_id) loop
  perform rpg_private.dungeon_capture(new.campaign_id, s.manifest_id, new.operation_id);
 end loop;
 return null;
end $$;

-- 3. rpg_loot: a ledger written anew after a load removed it (or past a restore) takes its next revision past the
-- history (the versions are unique per revision). Patched in place; nothing else changes.
do $$ declare d text; patched text; begin
 d := pg_get_functiondef('public.rpg_loot(uuid,uuid,text,jsonb)'::regprocedure);
 patched := replace(d, 'nextrev:=coalesce(cur,0)+1;',
  'nextrev:=greatest(coalesce(cur,0),coalesce((select max(v.revision) from rpg_private.loot_ledger_versions v where v.campaign_id=p_campaign_id),0))+1;');
 if patched = d then raise exception 'rpg_loot: the ledger revision to patch was not found'; end if;
 execute patched;
end $$;

revoke all on function rpg_private.loot_capture(uuid, uuid, text), rpg_private.loot_restore(uuid, uuid),
  rpg_private.timeline_capture(uuid), rpg_private.timeline_capture_before_loot(uuid),
  rpg_private.timeline_activate(uuid, uuid, uuid), rpg_private.timeline_activate_before_loot(uuid, uuid, uuid),
  rpg_private.loot_operation_saved(), rpg_private.dungeon_operation_saved() from public, anon, authenticated;
commit;
