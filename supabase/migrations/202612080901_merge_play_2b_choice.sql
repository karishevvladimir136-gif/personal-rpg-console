-- MERGE_PLAY_2B amendment 11: when the DM ends a turn on a choice that is the player's (the targets, a split of darts or
-- healing, which door, a slot level), finish_turn names its options (`dmLoop.meta.choice`: { options: [2..6 short
-- strings], split?: 2..12 }) and the play surface shows them as chips; a split is also clicked on the grid. The public
-- turn carries that object as it was recorded — public by nature (the question was asked in the story).
-- Additive only: the projection wrapped once more, no table changes.
begin;

alter function rpg_private.runtime_public_turn(rpg_private.turns) rename to runtime_public_turn_before_choice;
create function rpg_private.runtime_public_turn(t rpg_private.turns)
returns jsonb language sql stable set search_path='' as $$
 select rpg_private.runtime_public_turn_before_choice(t)||
   case when t.runtime_identity='dm-loop-v1' and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,choice}')='object'
          and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,choice,options}')='array'
          and octet_length((t.checkpoint#>'{dmLoop,meta,choice}')::text)<=1200
     then jsonb_build_object('choice',t.checkpoint#>'{dmLoop,meta,choice}')
     else '{}'::jsonb end
$$;
revoke all on function rpg_private.runtime_public_turn_before_choice(rpg_private.turns),rpg_private.runtime_public_turn(rpg_private.turns) from public,anon,authenticated;

commit;
