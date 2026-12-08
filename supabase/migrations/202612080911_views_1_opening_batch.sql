-- VIEWS_1 Part 4 item 10: the picture autopilot's «openingBatch» switch — the whole starting set drawn in one batch when
-- the opening shows (on by default in the app). The autopilot validator took exactly eight keys, so the ninth would have
-- refused every picture-settings save; it now takes «openingBatch» as an optional boolean. A stored autopilot without it
-- reads as on (the app's parser). Additive only: the validator replaced with the same signature, grants as they were.
begin;

create or replace function rpg_private.picture_autopilot_valid(v jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare k text; begin
 perform rpg_private.fields(v,array['enabled','items','portraits','figures','places','holdings','autoAccept','provider'],array['openingBatch']);
 foreach k in array array['enabled','items','portraits','figures','places','holdings','autoAccept'] loop
  perform rpg_private.assert(jsonb_typeof(v->k)='boolean');
 end loop;
 perform rpg_private.assert(not (v ? 'openingBatch') or jsonb_typeof(v->'openingBatch')='boolean');
 perform rpg_private.assert(v->>'provider' in ('fal','openai'));
end $$;

revoke all on function rpg_private.picture_autopilot_valid(jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 revoke all on function rpg_private.picture_autopilot_valid(jsonb) from service_role;
end if; end $$;

commit;
