-- PLAY_4_FIXES_2 item 2 (docs/stages/PLAY_4_FIXES_2.md): a rewind goes through the saves. PLAYTEST_MODEL_1, turn 20: the
-- player's «take it back» was honoured in the story while the place clock stayed at «day 2, 00:31», the long rest was
-- counted from it, the journal kept the undone road and the undone farm scene came back word for word. Additive only.
--   1. Every committed dm-loop game or companion turn leaves a save point of the new kind «rewind» (trigger
--      'rewind:'||op): the state after that turn, whatever the autosave policy. The player's saves list never shows
--      them (timeline_read lists manual, quick, safety and autosave points).
--   2. public.rpg_rewind takes back a committed game turn: it loads the rewind point of the game turn before it through
--      rpg_saves' own load (a safety save of the present, a new timeline from the point, the landing's 2D rows and the
--      dungeon written back), then leaves the DM a one-line note of what was undone in the private facts (dm_state's
--      fact bucket, key «rewound») of the restored timeline. The clock, the journal, the log and the places are the
--      save's.

alter table rpg_private.save_points drop constraint if exists save_points_kind_check;
alter table rpg_private.save_points add constraint save_points_kind_check check(kind in ('manual','quick','autosave','safety','rewind'));

-- 1. The rewind point after a committed dm-loop game turn ------------------------------------------------------------------
alter function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) rename to rpg_runtime_before_play_4_fixes_2_rewind;

create function public.rpg_runtime(p_owner_id uuid,p_campaign_id uuid,p_action text,
  p_payload jsonb default '{}',p_timeline jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; op uuid; t rpg_private.turns%rowtype;
begin
 result:=public.rpg_runtime_before_play_4_fixes_2_rewind(p_owner_id,p_campaign_id,p_action,p_payload,p_timeline);
 if p_action='commit' and jsonb_typeof(result)='object' and result->>'status'='committed' then
   op:=(p_payload->>'operationId')::uuid;
   select * into t from rpg_private.turns where id=op and campaign_id=p_campaign_id;
   if t.id is not null and t.runtime_identity='dm-loop-v1' and t.input->>'mode' in ('game','companion') then
     perform rpg_private.timeline_save(p_campaign_id,'rewind','After turn','rewind:'||op::text);
   end if;
 end if;
 return result;
end $$;

-- 2. The rewind itself --------------------------------------------------------------------------------------------------
create function public.rpg_rewind(p_owner_id uuid,p_campaign_id uuid,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare cid uuid:=p_campaign_id; undone rpg_private.turns%rowtype; prev uuid; point rpg_private.save_points%rowtype;
  loaded jsonb; note jsonb; contents jsonb;
begin
 if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id) then raise exception 'rpg_forbidden' using errcode='42501'; end if;
 perform rpg_private.assert(cid is not null and jsonb_typeof(p_payload)='object' and octet_length(p_payload::text)<=10000);
 perform rpg_private.fields(p_payload,array['requestId','campaignId','timeline','expectedRevision','expectedSavesRevision','operationId','label','note']);
 perform rpg_private.assert((p_payload->'note' is null or (jsonb_typeof(p_payload->'note')='string' and length(p_payload->>'note')<=600))
   and jsonb_typeof(p_payload->'label')='string' and length(btrim(p_payload->>'label')) between 1 and 200);
 perform 1 from public.rpg_campaigns where id=cid for update; if not found then raise exception 'rpg_not_found'; end if;
 select * into undone from rpg_private.turns where campaign_id=cid and id=(p_payload->>'operationId')::uuid;
 if undone.id is null then raise exception 'rpg_not_found'; end if;
 if undone.status<>'committed' or undone.runtime_identity is distinct from 'dm-loop-v1' or undone.input->>'mode' not in ('game','companion')
   then raise exception 'rpg_validation'; end if;
 -- The game turn before it, on this timeline: its rewind point is the state the undone turn started from.
 select id into prev from rpg_private.turns where campaign_id=cid and status='committed' and runtime_identity='dm-loop-v1'
   and input->>'mode' in ('game','companion') and sequence<undone.sequence
   order by sequence desc limit 1;
 if prev is null then raise exception 'rpg_validation' using detail='nothing before the first turn to go back to'; end if;
 select * into point from rpg_private.save_points where campaign_id=cid and kind='rewind' and trigger_key='rewind:'||prev::text
   order by created_at desc, id desc limit 1;
 if point.id is null then raise exception 'rpg_not_found' using detail='no rewind point for the turn before'; end if;
 loaded:=public.rpg_saves(p_owner_id,cid,'load',jsonb_build_object('requestId',p_payload->'requestId','campaignId',cid,'timeline',p_payload->'timeline',
   'expectedRevision',p_payload->'expectedRevision','expectedSavesRevision',p_payload->'expectedSavesRevision','saveId',point.id,'label',p_payload->'label','recovery',true));
 -- The DM's note, in the restored timeline's private facts: shown until a game turn commits after the rewind.
 -- What was undone, from the turn's own record: the player's line and the start of its narration (the DM's words, when
 -- the DM asked for the rewind, after them).
 note:=jsonb_build_object('undone',undone.id,'after',prev,'note',
   'The player took back the turn «'||left(regexp_replace(btrim(coalesce(undone.input->>'input','')),'\s+',' ','g'),200)||'»'
   ||case when coalesce(btrim(undone.narration),'')<>'' then ', which told: «'||left(regexp_replace(btrim(undone.narration),'\s+',' ','g'),160)||'…»' else '' end
   ||case when coalesce(btrim(p_payload->>'note'),'')<>'' then ' ('||btrim(p_payload->>'note')||')' else '' end
   ||'. It did not happen: the clock, the places, the journal and the things are as before it. If the party goes that way again, tell it fresh, in new words.');
 select coalesce(s.contents,'{}'::jsonb) into contents from rpg_private.dm_state s where s.campaign_id=cid for update;
 contents:=coalesce(contents,'{}'::jsonb);
 contents:=jsonb_set(contents,'{fact}',coalesce(case when jsonb_typeof(contents->'fact')='object' then contents->'fact' end,'{}'::jsonb)||jsonb_build_object('rewound',note::text));
 insert into rpg_private.dm_state(campaign_id,contents) values(cid,contents)
   on conflict(campaign_id) do update set contents=excluded.contents,revision=rpg_private.dm_state.revision+1,updated_at=now();
 return loaded||jsonb_build_object('rewound',note);
end $$;

revoke all on function public.rpg_runtime_before_play_4_fixes_2_rewind(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.rpg_rewind(uuid,uuid,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) to service_role;
  grant execute on function public.rpg_rewind(uuid,uuid,jsonb) to service_role;
end if; end $$;
