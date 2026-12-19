-- Keep 068's settings allow-list. Only a server execution pin can name the
-- fixed-effort OpenRouter pilot. No change to stored campaigns or existing turns.
begin;
create or replace function rpg_private.dm_turn_model_selection(v jsonb, role text default 'turn') returns void
language plpgsql immutable set search_path='' as $$
declare m text; begin
 perform rpg_private.fields(v,array['providerId','modelId','reasoning']);
 perform rpg_private.assert(role in ('turn','writer','bookkeeper','pin'));
 m:=v->>'modelId';
 perform rpg_private.assert(
  (v->>'providerId'='anthropic' and (m='claude-opus-5-5'
    or (m='claude-fable-5-1' and role in ('writer','pin'))
    or (m='claude-sonnet-5-5' and role='bookkeeper')))
  or (v->>'providerId'='openai' and (
    (m='gpt-6-astra' and role in ('turn','pin'))
    or (m='gpt-6.3-astra' and role='pin' and v->>'reasoning'='low'))));
 perform rpg_private.assert(v->'reasoning'='null'::jsonb or (jsonb_typeof(v->'reasoning')='string'
  and v->>'reasoning' in ('low','medium','high','xhigh','max')));
end $$;
revoke all on function rpg_private.dm_turn_model_selection(jsonb,text) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 revoke all on function rpg_private.dm_turn_model_selection(jsonb,text) from service_role;
end if; end $$;

commit;
