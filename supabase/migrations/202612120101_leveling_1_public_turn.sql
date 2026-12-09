-- LEVELING_1 Part 2: the player's level bar and the «Level up» card (`dmLoop.meta.leveling`: the hero's level, the
-- level earned, the experience on the bar, the card's hit die and choices, the last few awards). The DM-only plan
-- (beats, place bands, the fight's foes) stays in the private fact `lv_state`; only this small object is public.
-- Additive only: the projection wrapped once more, no table changes.
begin;

alter function rpg_private.runtime_public_turn(rpg_private.turns) rename to runtime_public_turn_before_leveling;
create function rpg_private.runtime_public_turn(t rpg_private.turns)
returns jsonb language sql stable set search_path='' as $$
 select rpg_private.runtime_public_turn_before_leveling(t)||
   case when t.runtime_identity='dm-loop-v1' and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,leveling}')='object'
          and (t.checkpoint#>>'{dmLoop,meta,leveling,v}')='1'
          and octet_length((t.checkpoint#>'{dmLoop,meta,leveling}')::text)<=4000
     then jsonb_build_object('leveling',t.checkpoint#>'{dmLoop,meta,leveling}')
     else '{}'::jsonb end
$$;
revoke all on function rpg_private.runtime_public_turn_before_leveling(rpg_private.turns),rpg_private.runtime_public_turn(rpg_private.turns) from public,anon,authenticated;

commit;
