-- FIX_PLAY_1 (the owner's first real game): what the roll cards carry beside the check, and the out-of-game notes.
--   * `cardLines` (`dmLoop.meta.cardLines`): by check id, the first sentence the DM told after the card (its «Outcome:»
--     line), the cards whose outcome the DM never told after one retry (the interface line «The DM did not say what came
--     of this roll» under each), and a ruling's three lines (amendment 15-cont: check, cost, ceiling). Public by nature:
--     the sentences are the narration's own, the ruling is shown on the player's card.
--   * `outOfGame` (`dmLoop.meta.outOfGame`): the DM's out-of-game notes, taken out of the narration — an interface line
--     under the prose. Public: the player would have read them in the story.
-- Additive only: the projection wrapped once more, no table changes.
begin;

alter function rpg_private.runtime_public_turn(rpg_private.turns) rename to runtime_public_turn_before_card_lines;
create function rpg_private.runtime_public_turn(t rpg_private.turns)
returns jsonb language sql stable set search_path='' as $$
 select rpg_private.runtime_public_turn_before_card_lines(t)||
   case when t.runtime_identity='dm-loop-v1' and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,cardLines}')='object'
          and octet_length((t.checkpoint#>'{dmLoop,meta,cardLines}')::text)<=8000
     then jsonb_build_object('cardLines',t.checkpoint#>'{dmLoop,meta,cardLines}')
     else '{}'::jsonb end||
   case when t.runtime_identity='dm-loop-v1' and jsonb_typeof(t.checkpoint#>'{dmLoop,meta,outOfGame}')='array'
          and octet_length((t.checkpoint#>'{dmLoop,meta,outOfGame}')::text)<=4000
     then jsonb_build_object('outOfGame',t.checkpoint#>'{dmLoop,meta,outOfGame}')
     else '{}'::jsonb end
$$;
revoke all on function rpg_private.runtime_public_turn_before_card_lines(rpg_private.turns),rpg_private.runtime_public_turn(rpg_private.turns) from public,anon,authenticated;

commit;
