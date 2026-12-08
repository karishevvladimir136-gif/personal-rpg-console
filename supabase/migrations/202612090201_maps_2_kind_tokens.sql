-- MAPS_2 Part 2 (docs/stages/MAPS_2.md «TOKENS»): a foe kind's token picture — one per stat block name per campaign
-- (constable, dock hand, cutthroat, wolf), drawn once at the cheap model from the kind's public record line in the
-- campaign's style and cached by kind; a named foe takes its kind's token until a portrait is drawn for them.
-- Additive only: the pictures composition check is widened for the new composition `token` (as migration 67 did for
-- «atlas» and the 2D Live one for «scene», «region», «battle»). The token's subject is the first foe on record of
-- that kind (an entity of the campaign, checked by `picture.create` as for any person), its caption the kind's name;
-- which kinds need one, and the prompt, are TypeScript (src/lib/visual-frame/foe-kinds.ts). No row changes here.
begin;

alter table rpg_private.pictures drop constraint pictures_composition_check;
alter table rpg_private.pictures add constraint pictures_composition_check
  check (composition in ('frame','portrait','figure','item','location','holding','atlas','scene','region','battle','spell','token'));
alter table rpg_private.pictures add constraint pictures_token_subject check (composition <> 'token' or (subject_kind = 'entity' and kind = 'anchor' and caption is not null));

commit;
