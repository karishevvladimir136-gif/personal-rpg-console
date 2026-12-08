-- TOWN_SEED_1 Part 1 (docs/stages/TOWN_SEED_1.md): the opening counts as the party's first entry into a settlement.
-- The opening commit may carry `townSeed`: the places any newcomer would have heard of, named by a cheap model for the
-- opening's settlement and built and checked in TypeScript (src/lib/gameplay/dm-loop/town-seed.ts, openingTownSeed).
-- They are written in the opening's own transaction through the record applier every turn uses
-- (rpg_private.runtime_change): the settlement when the opening place lies in one not yet recorded (visited — the hero
-- stands in it), the opening place's town detail and district, and every seeded place as `rumored` («heard of»).
-- Additive only: rpg_bootstrap is renamed and wrapped as migration 63 did; the key is stripped before delegating, so
-- every older contract check stays exact. A replay of an approved opening (or one whose place already carries its town)
-- writes nothing. The timeline head is captured again after the writes, as the opening itself does at its end.
begin;

alter function public.rpg_bootstrap(uuid,uuid,text,jsonb)
  rename to rpg_bootstrap_before_town_seed;

create function rpg_private.town_seed_name(v jsonb) returns void
language plpgsql immutable set search_path='' as $$ begin
  perform rpg_private.assert(jsonb_typeof(v)='string' and length(btrim(v#>>'{}')) between 1 and 160);
end $$;

create function rpg_private.town_seed_line(v jsonb) returns void
language plpgsql immutable set search_path='' as $$ begin
  perform rpg_private.assert(v is null or v='null'::jsonb or
    (jsonb_typeof(v)='string' and length(v#>>'{}')<=2000));
end $$;

create function public.rpg_bootstrap(p_owner_id uuid,p_campaign_id uuid,
  p_action text,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare seed jsonb; result jsonb; op uuid; approved_before boolean; place public.rpg_locations%rowtype;
  parent uuid; x jsonb; i integer:=0; own jsonb; mid uuid; begin
  if not (p_action='opening.commit' and jsonb_typeof(p_payload)='object' and p_payload ? 'townSeed') then
    return public.rpg_bootstrap_before_town_seed(p_owner_id,p_campaign_id,p_action,p_payload);
  end if;
  seed:=p_payload->'townSeed';
  op:=(p_payload->>'draftId')::uuid;
  approved_before:=exists(select 1 from rpg_private.world_commands c
    where c.campaign_id=p_campaign_id and c.id=rpg_private.wave4_id(op,'bootstrap:approved'));
  -- The opening itself first: its owner, fence and review checks decide before anything of the seed is written.
  result:=public.rpg_bootstrap_before_town_seed(p_owner_id,p_campaign_id,p_action,p_payload-'townSeed');
  if approved_before or seed is null or seed='null'::jsonb then return result; end if;
  perform rpg_private.assert(jsonb_typeof(seed)='object' and seed->'v'='1'::jsonb and
    jsonb_typeof(seed->'places')='array' and jsonb_array_length(seed->'places') between 1 and 10 and
    jsonb_typeof(seed->'opening')='object' and jsonb_typeof(seed#>'{opening,town}')='object' and
    (seed->'settlement' is null or seed->'settlement'='null'::jsonb or jsonb_typeof(seed->'settlement')='object'));
  select l.* into strict place from public.rpg_public_state s
    join public.rpg_locations l on l.id=s.current_location_id and l.campaign_id=s.campaign_id
    where s.campaign_id=p_campaign_id for update of l;
  if place.detail ? 'town' then return result; end if;
  if jsonb_typeof(seed->'settlement')='object' then
    perform rpg_private.town_seed_name(seed#>'{settlement,name}');
    perform rpg_private.town_seed_line(seed#>'{settlement,description}');
    perform rpg_private.assert(jsonb_typeof(seed#>'{settlement,detail,town}')='object');
    parent:=rpg_private.wave4_id(op,'town-seed:settlement');
    perform rpg_private.runtime_change(p_campaign_id,op,jsonb_build_object('family','locations','id',parent,
      'expectedRevision',null,'values',jsonb_build_object('name',btrim(seed#>>'{settlement,name}'),
        'description',coalesce(seed#>>'{settlement,description}',''),'status','visited',
        'detail',jsonb_build_object('town',seed#>'{settlement,detail,town}'))));
  end if;
  own:=jsonb_build_object('town',seed#>'{opening,town}')
    ||case when parent is null then '{}'::jsonb else jsonb_build_object('parentId',parent) end
    ||case when jsonb_typeof(seed#>'{opening,whereabouts}')='string'
      then jsonb_build_object('whereabouts',left(seed#>>'{opening,whereabouts}',300)) else '{}'::jsonb end;
  perform rpg_private.runtime_change(p_campaign_id,op,jsonb_build_object('family','locations','id',place.id,
    'expectedRevision',place.revision,'values',jsonb_build_object('detail',coalesce(place.detail,'{}'::jsonb)||own)));
  for x in select value from jsonb_array_elements(seed->'places') loop
    perform rpg_private.assert(jsonb_typeof(x)='object' and jsonb_typeof(x->'town')='object');
    perform rpg_private.town_seed_name(x->'name');
    perform rpg_private.town_seed_line(x->'description');
    perform rpg_private.runtime_change(p_campaign_id,op,jsonb_build_object('family','locations',
      'id',rpg_private.wave4_id(op,'town-seed:place:'||i),'expectedRevision',null,'values',jsonb_build_object(
        'name',btrim(x->>'name'),'description',coalesce(x->>'description',''),'status','rumored',
        'detail',jsonb_build_object('parentId',coalesce(parent,place.id),'town',x->'town')
          ||case when jsonb_typeof(x->'whereabouts')='string'
            then jsonb_build_object('whereabouts',left(x->>'whereabouts',300)) else '{}'::jsonb end)));
    i:=i+1;
  end loop;
  mid:=rpg_private.timeline_capture(p_campaign_id);
  update rpg_private.timelines set head_manifest_id=mid,head_public=rpg_private.timeline_public_metadata(p_campaign_id)
    where campaign_id=p_campaign_id and id=(rpg_private.timeline_fence(p_campaign_id)->>'timelineId')::uuid;
  return result;
end $$;

revoke all on function rpg_private.town_seed_name(jsonb),rpg_private.town_seed_line(jsonb)
  from public,anon,authenticated;
revoke all on function public.rpg_bootstrap_before_town_seed(uuid,uuid,text,jsonb)
  from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  revoke all on function public.rpg_bootstrap_before_town_seed(uuid,uuid,text,jsonb) from service_role;
  revoke all on function rpg_private.town_seed_name(jsonb),rpg_private.town_seed_line(jsonb) from service_role;
end if; end $$;
revoke all on function public.rpg_bootstrap(uuid,uuid,text,jsonb)
  from public,anon,authenticated;
grant execute on function public.rpg_bootstrap(uuid,uuid,text,jsonb)
  to service_role;
commit;
