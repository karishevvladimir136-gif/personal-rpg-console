-- CHECK_TURN_1 Part 1: the DM's ask_check ends its turn on a check the player's character makes (`dmLoop.meta.askedCheck`:
-- the reason, the bonuses with their sources, the difficulty in words, and the `roll` the answer turn runs). The public
-- turn carries that object as it was recorded — public by nature (the check was asked in the story) — so the card shows
-- it, a save carries it with the turn, and the next game turn's server reads it to roll the answer.
-- Additive only: the projection wrapped once more, no table changes.
begin;

alter function rpg_private.runtime_public_turn(rpg_private.turns) rename to runtime_public_turn_before_ask;
create function rpg_private.runtime_public_turn(t rpg_private.turns)
returns jsonb language sql stable set search_path='' as $$
 select rpg_private.runtime_public_turn_before_ask(t)||
   case when t.runtime_identity='dm-loop-v1' and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,askedCheck}')='object'
          and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,askedCheck,roll}')='object'
          and octet_length((t.checkpoint#>'{dmLoop,meta,askedCheck}')::text)<=4000
     then jsonb_build_object('askedCheck',t.checkpoint#>'{dmLoop,meta,askedCheck}')
     else '{}'::jsonb end
$$;
revoke all on function rpg_private.runtime_public_turn_before_ask(rpg_private.turns),rpg_private.runtime_public_turn(rpg_private.turns) from public,anon,authenticated;

commit;
