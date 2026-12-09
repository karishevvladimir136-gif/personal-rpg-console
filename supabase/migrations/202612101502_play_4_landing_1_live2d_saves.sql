-- PLAY_4_LANDING_1 Part 2 (docs/stages/PLAY_4_LANDING_1.md): loading a save in a campaign with a 2D scene sheet. The
-- live2d rows — scene sheets, points of interest (202610210200) and battle maps (202610210201) — hold a foreign key to
-- the place records, and a load (or a switch of timeline) deletes and re-inserts every place record of the campaign, so
-- the load failed with «violates foreign key constraint live2d_scenes_campaign_id_location_id_fkey». The fault is as
-- old as those tables (October); MERGE_ROUND_2 fixed the same fault for the dungeon's rows (202612100401). Fixed here
-- the same way:
--  * a save carries the 2D rows: every manifest the save engine captures points (live2d_manifest_rows) into an
--    append-only, content-addressed history of the rows (live2d_row_versions) — the scene sheets, the points of
--    interest, the battle maps and the DM's latent seeds (whose discovery points at a point of interest);
--  * during a restore, a place record's 2D rows give way first (they are kept aside in live2d_restore_stash), and after
--    it, in the same transaction and in dependency order (scenes, battle maps, points of interest, then seeds), the
--    save's rows are written back for the places that came back. A scene or battle map whose sheet revision is the
--    one the save holds keeps its current row (a picture drawn after the save for the same sheet is not lost); a draw
--    that was in flight at the save comes back «failed», never stuck at «drawing». A save made before this migration
--    has no capture: the current rows of the places that come back are kept (re-pointed), the rest go with their places.
-- Additive only: new tables, functions and a trigger; timeline_capture and timeline_activate are wrapped (renamed, as
-- 202612100401 did). Applying it changes or removes no row.
begin;

-- 1. The history and the pointers.
create table rpg_private.live2d_row_versions (
  id bigserial primary key,
  campaign_id uuid not null references public.rpg_campaigns(id),
  kind text not null check (kind in ('scene','battle','poi','seed')),
  row_key uuid not null,
  digest text not null check (digest ~ '^[0-9a-f]{64}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  unique (campaign_id, kind, row_key, digest)
);
alter table rpg_private.live2d_row_versions enable row level security;
revoke all on rpg_private.live2d_row_versions from public, anon, authenticated;
create function rpg_private.live2d_row_version_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'rpg_conflict'; end $$;
create trigger live2d_row_version_immutable before update or delete on rpg_private.live2d_row_versions
  for each row execute function rpg_private.live2d_row_version_immutable();

-- A manifest captured with its 2D rows (none, too, is a capture); a manifest with no row here predates this migration.
create table rpg_private.live2d_manifests (
  campaign_id uuid not null,
  manifest_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (campaign_id, manifest_id),
  foreign key (campaign_id, manifest_id) references rpg_private.timeline_manifests(campaign_id, id)
);
alter table rpg_private.live2d_manifests enable row level security;
revoke all on rpg_private.live2d_manifests from public, anon, authenticated;
create table rpg_private.live2d_manifest_rows (
  campaign_id uuid not null,
  manifest_id uuid not null,
  version_id bigint not null references rpg_private.live2d_row_versions(id),
  primary key (campaign_id, manifest_id, version_id),
  foreign key (campaign_id, manifest_id) references rpg_private.live2d_manifests(campaign_id, manifest_id)
);
alter table rpg_private.live2d_manifest_rows enable row level security;
revoke all on rpg_private.live2d_manifest_rows from public, anon, authenticated;

-- The rows kept aside while a restore deletes the place records (emptied before the restore's transaction ends).
create table rpg_private.live2d_restore_stash (
  campaign_id uuid not null,
  kind text not null check (kind in ('scene','battle','poi','seed')),
  row_key uuid not null,
  data jsonb not null,
  primary key (campaign_id, kind, row_key)
);
alter table rpg_private.live2d_restore_stash enable row level security;
revoke all on rpg_private.live2d_restore_stash from public, anon, authenticated;

-- 2. The capture: the campaign's current 2D rows, as pointers into the history, for one manifest.
create function rpg_private.live2d_current(cid uuid) returns table(kind text, row_key uuid, data jsonb)
language sql stable set search_path='' as $$
 select 'scene', s.location_id, to_jsonb(s) from rpg_private.live2d_scenes s where s.campaign_id = cid
 union all select 'battle', b.location_id, to_jsonb(b) from rpg_private.live2d_battle_maps b where b.campaign_id = cid
 union all select 'poi', p.id, to_jsonb(p) from rpg_private.live2d_pois p where p.campaign_id = cid
 union all select 'seed', d.id, to_jsonb(d) from rpg_private.live2d_seeds d where d.campaign_id = cid
$$;
create function rpg_private.live2d_capture(cid uuid, mid uuid) returns void
language plpgsql set search_path='' as $$
begin
 insert into rpg_private.live2d_row_versions(campaign_id, kind, row_key, digest, data)
  select cid, c.kind, c.row_key, encode(sha256(convert_to(c.data::text, 'UTF8')), 'hex'), c.data from rpg_private.live2d_current(cid) c
  on conflict (campaign_id, kind, row_key, digest) do nothing;
 delete from rpg_private.live2d_manifest_rows where campaign_id = cid and manifest_id = mid;
 insert into rpg_private.live2d_manifests(campaign_id, manifest_id) values (cid, mid) on conflict do nothing;
 insert into rpg_private.live2d_manifest_rows(campaign_id, manifest_id, version_id)
  select cid, mid, v.id from rpg_private.live2d_current(cid) c
   join rpg_private.live2d_row_versions v on v.campaign_id = cid and v.kind = c.kind and v.row_key = c.row_key
    and v.digest = encode(sha256(convert_to(c.data::text, 'UTF8')), 'hex')
  on conflict do nothing;
end $$;

-- 3. During a restore, a place record's 2D rows give way: kept aside, then removed (a seed's discovery that points at
-- one of them is kept aside and cleared). Only inside a restore; a place deleted any other way is untouched here.
create function rpg_private.live2d_restore_vacate() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if rpg_private.timeline_restoring(old.campaign_id) then
  insert into rpg_private.live2d_restore_stash(campaign_id, kind, row_key, data)
   select d.campaign_id, 'seed', d.id, to_jsonb(d) from rpg_private.live2d_seeds d
    where d.campaign_id = old.campaign_id and d.discovered_poi_id in (select p.id from rpg_private.live2d_pois p where p.campaign_id = old.campaign_id and p.location_id = old.id)
   on conflict do nothing;
  update rpg_private.live2d_seeds d set discovered_poi_id = null
   where d.campaign_id = old.campaign_id and d.discovered_poi_id in (select p.id from rpg_private.live2d_pois p where p.campaign_id = old.campaign_id and p.location_id = old.id);
  insert into rpg_private.live2d_restore_stash(campaign_id, kind, row_key, data)
   select p.campaign_id, 'poi', p.id, to_jsonb(p) from rpg_private.live2d_pois p where p.campaign_id = old.campaign_id and p.location_id = old.id
   union all select s.campaign_id, 'scene', s.location_id, to_jsonb(s) from rpg_private.live2d_scenes s where s.campaign_id = old.campaign_id and s.location_id = old.id
   union all select b.campaign_id, 'battle', b.location_id, to_jsonb(b) from rpg_private.live2d_battle_maps b where b.campaign_id = old.campaign_id and b.location_id = old.id
   on conflict do nothing;
  delete from rpg_private.live2d_pois where campaign_id = old.campaign_id and location_id = old.id;
  delete from rpg_private.live2d_scenes where campaign_id = old.campaign_id and location_id = old.id;
  delete from rpg_private.live2d_battle_maps where campaign_id = old.campaign_id and location_id = old.id;
 end if;
 return old;
end $$;
create trigger live2d_restore_vacate before delete on public.rpg_locations
  for each row execute function rpg_private.live2d_restore_vacate();

-- 4. After the restore: the save's rows (or, for a save without a capture, the rows kept aside) for the places that came
-- back, in dependency order. A row is written whole from its record (jsonb_populate_record), as the save engine does.
create function rpg_private.live2d_restore(cid uuid, mid uuid) returns void
language plpgsql set search_path='' as $$
declare captured boolean; r record; d jsonb; kept jsonb;
begin
 captured := exists(select 1 from rpg_private.live2d_manifests m where m.campaign_id = cid and m.manifest_id = mid);
 -- what is left of the current rows (none for places, as the restore deleted every place; the seeds stand)
 insert into rpg_private.live2d_restore_stash(campaign_id, kind, row_key, data)
  select cid, c.kind, c.row_key, c.data from rpg_private.live2d_current(cid) c on conflict do nothing;
 delete from rpg_private.live2d_seeds where campaign_id = cid;
 delete from rpg_private.live2d_pois where campaign_id = cid;
 delete from rpg_private.live2d_scenes where campaign_id = cid;
 delete from rpg_private.live2d_battle_maps where campaign_id = cid;
 for r in
  select k.kind, k.row_key, k.data, k.ord from (
   select v.kind, v.row_key, v.data, case v.kind when 'scene' then 1 when 'battle' then 2 when 'poi' then 3 else 4 end ord
     from rpg_private.live2d_manifest_rows m join rpg_private.live2d_row_versions v on v.id = m.version_id and v.campaign_id = cid
    where captured and m.campaign_id = cid and m.manifest_id = mid
   union all
   select s.kind, s.row_key, s.data, case s.kind when 'scene' then 1 when 'battle' then 2 when 'poi' then 3 else 4 end
     from rpg_private.live2d_restore_stash s where not captured and s.campaign_id = cid) k
  order by k.ord, k.row_key loop
  d := r.data;
  if r.kind in ('scene', 'battle', 'poi') and not exists(select 1 from public.rpg_locations l where l.campaign_id = cid and l.id = (d->>'location_id')::uuid) then continue; end if;
  if captured and r.kind = 'scene' then
   select s.data into kept from rpg_private.live2d_restore_stash s where s.campaign_id = cid and s.kind = 'scene' and s.row_key = r.row_key;
   if kept is not null and kept->'revision' = d->'revision' and kept->'sheet' = d->'sheet' then d := kept;
   elsif d->>'status' = 'drawing' then d := d || jsonb_build_object('status', 'failed', 'error', 'The save was made while this picture was drawing.'); end if;
  elsif captured and r.kind = 'battle' then
   select s.data into kept from rpg_private.live2d_restore_stash s where s.campaign_id = cid and s.kind = 'battle' and s.row_key = r.row_key;
   if kept is not null and kept->'sheet_revision' = d->'sheet_revision' then d := kept;
   elsif d->>'status' = 'drawing' then d := d || jsonb_build_object('status', 'failed'); end if;
  end if;
  kept := null;
  if r.kind = 'scene' then insert into rpg_private.live2d_scenes select * from jsonb_populate_record(null::rpg_private.live2d_scenes, d);
  elsif r.kind = 'battle' then insert into rpg_private.live2d_battle_maps select * from jsonb_populate_record(null::rpg_private.live2d_battle_maps, d);
  elsif r.kind = 'poi' then insert into rpg_private.live2d_pois select * from jsonb_populate_record(null::rpg_private.live2d_pois, d);
  else
   if d->>'discovered_poi_id' is not null and not exists(select 1 from rpg_private.live2d_pois p where p.campaign_id = cid and p.id = (d->>'discovered_poi_id')::uuid) then
    d := d || jsonb_build_object('discovered_poi_id', null);
   end if;
   insert into rpg_private.live2d_seeds select * from jsonb_populate_record(null::rpg_private.live2d_seeds, d);
  end if;
 end loop;
 delete from rpg_private.live2d_restore_stash where campaign_id = cid;
end $$;

-- 5. Every manifest the save engine captures carries the 2D rows; activating one writes them back.
alter function rpg_private.timeline_capture(uuid) rename to timeline_capture_before_live2d;
create function rpg_private.timeline_capture(cid uuid) returns uuid
language plpgsql set search_path='' as $$
declare mid uuid;
begin
 mid := rpg_private.timeline_capture_before_live2d(cid);
 perform rpg_private.live2d_capture(cid, mid);
 return mid;
end $$;

alter function rpg_private.timeline_activate(uuid, uuid, uuid) rename to timeline_activate_before_live2d;
create function rpg_private.timeline_activate(cid uuid, mid uuid, target uuid) returns void
language plpgsql set search_path='' as $$
begin
 perform rpg_private.timeline_activate_before_live2d(cid, mid, target);
 perform rpg_private.live2d_restore(cid, mid);
end $$;

revoke all on function rpg_private.live2d_current(uuid), rpg_private.live2d_capture(uuid, uuid), rpg_private.live2d_restore_vacate(),
  rpg_private.live2d_restore(uuid, uuid), rpg_private.live2d_row_version_immutable(), rpg_private.timeline_capture(uuid),
  rpg_private.timeline_capture_before_live2d(uuid), rpg_private.timeline_activate(uuid, uuid, uuid),
  rpg_private.timeline_activate_before_live2d(uuid, uuid, uuid) from public, anon, authenticated;
commit;
