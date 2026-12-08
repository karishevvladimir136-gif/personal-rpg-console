-- MAPS_2 Part 3 (SCENE_THINGS): the things in sight on the turn record.
--   * `inSight` (`dmLoop.meta.inSight`): finish_turn's list of the things in the hero's sight at the end of the turn that
--     are not records — a boat, a cart, an animal, a stranger, an object, a light — each with its name, kind, bearing from
--     the hero (a compass point and feet, or a cell of the fight's grid) and whether it moves. Public by nature: the
--     narration put each of them in the hero's perception; the place's map from above draws the latest turn's list.
-- Additive only: the projection wrapped once more (as 202612090101 did), no table changes.
begin;

alter function rpg_private.runtime_public_turn(rpg_private.turns) rename to runtime_public_turn_before_in_sight;
create function rpg_private.runtime_public_turn(t rpg_private.turns)
returns jsonb language sql stable set search_path='' as $$
 select rpg_private.runtime_public_turn_before_in_sight(t)||
   case when t.runtime_identity='dm-loop-v1' and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,inSight}')='array'
          and octet_length((t.checkpoint#>'{dmLoop,meta,inSight}')::text)<=6000
     then jsonb_build_object('inSight',t.checkpoint#>'{dmLoop,meta,inSight}')
     else '{}'::jsonb end
$$;
revoke all on function rpg_private.runtime_public_turn_before_in_sight(rpg_private.turns),rpg_private.runtime_public_turn(rpg_private.turns) from public,anon,authenticated;

commit;
