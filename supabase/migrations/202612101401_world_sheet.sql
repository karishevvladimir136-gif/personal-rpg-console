-- WORLD_1 Part 2 (docs/stages/WORLD_1.md): the world sheet — one grid of the continent with the realms, capitals,
-- gods, legends and roads on it, built by a background job after «Play» (or on the owner's «Build the world»).
-- One row per build: a build in flight («building»), the sheet it produced («ready») or why it did not («failed»).
-- A finished row is history and never changes; a rebuild is a new version. The sheet holds the DM's side too
-- (what a realm fears), so the table is private; the client receives the public projection from the server.
-- Additive only. Logic lives in TypeScript (src/lib/world/sheet.ts, assemble.ts); this file keeps the invariants.
begin;

create table rpg_private.world_sheets (
  campaign_id uuid not null references public.rpg_campaigns(id),
  version integer not null check (version > 0),
  status text not null check (status in ('building','ready','failed')),
  trigger text not null check (trigger in ('play','owner')),
  sheet jsonb check (sheet is null or jsonb_typeof(sheet) = 'object'),
  job jsonb not null default '{}' check (jsonb_typeof(job) = 'object'),
  document_id uuid,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, version),
  check ((status = 'ready') = (sheet is not null))
);
-- one build in flight per campaign
create unique index world_sheets_one_building on rpg_private.world_sheets(campaign_id) where status = 'building';
alter table rpg_private.world_sheets enable row level security;
revoke all on rpg_private.world_sheets from public, anon, authenticated;

-- A finished build is history: never changed, never deleted.
create function rpg_private.world_sheet_immutable() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op = 'UPDATE' and old.status = 'building' then return new; end if;
 raise exception 'rpg_conflict';
end $$;
create trigger world_sheet_immutable before update or delete on rpg_private.world_sheets
  for each row execute function rpg_private.world_sheet_immutable();

create function rpg_private.world_sheet_json(p_campaign_id uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
  'campaignId', p_campaign_id,
  'status', coalesce((select w.status from rpg_private.world_sheets w where w.campaign_id=p_campaign_id order by w.version desc limit 1), 'none'),
  'version', coalesce((select max(w.version) from rpg_private.world_sheets w where w.campaign_id=p_campaign_id), 0),
  'trigger', (select w.trigger from rpg_private.world_sheets w where w.campaign_id=p_campaign_id order by w.version desc limit 1),
  'job', coalesce((select w.job from rpg_private.world_sheets w where w.campaign_id=p_campaign_id order by w.version desc limit 1), '{}'::jsonb),
  'startedAt', (select w.started_at from rpg_private.world_sheets w where w.campaign_id=p_campaign_id order by w.version desc limit 1),
  'updatedAt', (select w.updated_at from rpg_private.world_sheets w where w.campaign_id=p_campaign_id order by w.version desc limit 1),
  'sheetVersion', coalesce((select max(w.version) from rpg_private.world_sheets w where w.campaign_id=p_campaign_id and w.status='ready'), 0),
  'sheet', (select w.sheet from rpg_private.world_sheets w where w.campaign_id=p_campaign_id and w.status='ready' order by w.version desc limit 1),
  'sheetJob', (select w.job from rpg_private.world_sheets w where w.campaign_id=p_campaign_id and w.status='ready' order by w.version desc limit 1),
  'documentId', (select w.document_id from rpg_private.world_sheets w where w.campaign_id=p_campaign_id and w.document_id is not null order by w.version desc limit 1));
$$;

create function public.rpg_world_sheet(p_owner_id uuid, p_campaign_id uuid, p_action text, p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 w rpg_private.world_sheets%rowtype; ver integer; stale integer;
begin
 if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
   then raise exception 'rpg_forbidden' using errcode='42501'; end if;
 perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
 if not found then raise exception 'rpg_not_found'; end if;

 if p_action='read' then
  perform rpg_private.fields(p_payload,'{}');
  return rpg_private.world_sheet_json(p_campaign_id);
 end if;

 -- A build begins: nothing while another is in flight, unless that one has been silent longer than the caller allows
 -- (a server that stopped mid-build) — then it is closed as failed and the new one starts.
 if p_action='begin' then
  perform rpg_private.fields(p_payload,array['trigger','staleSeconds']);
  perform rpg_private.assert(p_payload->>'trigger' in ('play','owner') and jsonb_typeof(p_payload->'staleSeconds')='number');
  stale:=(p_payload->>'staleSeconds')::integer;
  perform rpg_private.assert(stale between 60 and 86400);
  select * into w from rpg_private.world_sheets x where x.campaign_id=p_campaign_id and x.status='building' for update;
  if found then
   if w.started_at > now() - make_interval(secs => stale) then
    return rpg_private.world_sheet_json(p_campaign_id) || jsonb_build_object('started',false);
   end if;
   update rpg_private.world_sheets x set status='failed',job=x.job || jsonb_build_object('error','stale'),updated_at=now()
    where x.campaign_id=p_campaign_id and x.version=w.version;
  end if;
  select coalesce(max(x.version),0)+1 into ver from rpg_private.world_sheets x where x.campaign_id=p_campaign_id;
  insert into rpg_private.world_sheets(campaign_id,version,status,trigger) values(p_campaign_id,ver,'building',p_payload->>'trigger');
  return rpg_private.world_sheet_json(p_campaign_id) || jsonb_build_object('started',true);
 end if;

 if p_action='save' then
  perform rpg_private.fields(p_payload,array['version','sheet','job','documentId']);
  perform rpg_private.assert(jsonb_typeof(p_payload->'version')='number' and jsonb_typeof(p_payload->'sheet')='object' and jsonb_typeof(p_payload->'job')='object'
    and (p_payload->'sheet'->>'version')='1' and jsonb_typeof(p_payload->'sheet'->'grid')='object'
    and length(p_payload->>'sheet') <= 400000 and length(p_payload->>'job') <= 20000);
  update rpg_private.world_sheets x set status='ready',sheet=p_payload->'sheet',job=p_payload->'job',
    document_id=case when p_payload->'documentId' is null or p_payload->'documentId'='null'::jsonb then null else (p_payload->>'documentId')::uuid end,updated_at=now()
   where x.campaign_id=p_campaign_id and x.version=(p_payload->>'version')::integer and x.status='building';
  if not found then raise exception 'rpg_conflict'; end if;
  return rpg_private.world_sheet_json(p_campaign_id);
 end if;

 if p_action='fail' then
  perform rpg_private.fields(p_payload,array['version','job']);
  perform rpg_private.assert(jsonb_typeof(p_payload->'version')='number' and jsonb_typeof(p_payload->'job')='object' and length(p_payload->>'job') <= 20000);
  update rpg_private.world_sheets x set status='failed',job=p_payload->'job',updated_at=now()
   where x.campaign_id=p_campaign_id and x.version=(p_payload->>'version')::integer and x.status='building';
  if not found then raise exception 'rpg_conflict'; end if;
  return rpg_private.world_sheet_json(p_campaign_id);
 end if;

 raise exception 'rpg_validation' using errcode='22023';
end $$;

revoke all on function rpg_private.world_sheet_immutable(),rpg_private.world_sheet_json(uuid) from public,anon,authenticated;
revoke all on function public.rpg_world_sheet(uuid,uuid,text,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 revoke all on function rpg_private.world_sheet_json(uuid) from service_role;
 grant execute on function public.rpg_world_sheet(uuid,uuid,text,jsonb) to service_role;
end if; end $$;
commit;
