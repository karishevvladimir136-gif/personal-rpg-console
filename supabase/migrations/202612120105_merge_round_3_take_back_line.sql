-- MERGE_ROUND_3 decision 10 (docs/stages/MERGE_ROUND_3.md): after a take-back the DM's out-of-game answer is carried over
-- as one line on the restored timeline («Taken back: the night march up the Pit Road» — the DM's own words), so the feed
-- shows what was undone. PLAY_4_FIXES_2's report: the feed ended at the turn before the undone one, and the answer that
-- said what was taken back went with the undone timeline. Additive only.
--   public.rpg_rewind takes one more, optional field, answerOperationId: the committed out-of-game turn that asked for the
--   take-back. After the load, one new committed out-of-game turn is written on the restored timeline: the player's
--   question as it was asked, and one line of narration, the DM's words of what was undone (the player's own line when the
--   DM gave none). The answer itself is not rewritten: it stays whole on the timeline the safety save keeps.
--   The lines carried by earlier take-backs stay in the feed through every later take-back, with or without an answer
--   (each is written back as it was: the point loaded was saved before them).
begin;

alter function public.rpg_rewind(uuid,uuid,jsonb) rename to rpg_rewind_before_take_back_line;

create function public.rpg_rewind(p_owner_id uuid,p_campaign_id uuid,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare cid uuid:=p_campaign_id; answer rpg_private.turns%rowtype; undone rpg_private.turns%rowtype; result jsonb;
  kept jsonb:='[]'; rowdata jsonb; cols text; vals text; rev integer; words text; line text; newid uuid:=gen_random_uuid();
begin
 if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id) then raise exception 'rpg_forbidden' using errcode='42501'; end if;
 perform rpg_private.assert(cid is not null and jsonb_typeof(p_payload)='object');
 perform 1 from public.rpg_campaigns where id=cid for update; if not found then raise exception 'rpg_not_found'; end if;
 if p_payload ? 'answerOperationId' then
   perform rpg_private.assert(jsonb_typeof(p_payload->'answerOperationId')='string'
     and (p_payload->>'answerOperationId') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$');
   select * into answer from rpg_private.turns where campaign_id=cid and id=(p_payload->>'answerOperationId')::uuid;
   if answer.id is null or answer.status<>'committed' or answer.input->>'mode'<>'ooc' then raise exception 'rpg_validation'; end if;
   select * into undone from rpg_private.turns where campaign_id=cid and id=(p_payload->>'operationId')::uuid;
 end if;
 -- The lines earlier take-backs carried, as they stand now: the load below would drop the ones after the point.
 select coalesce(jsonb_agg(to_jsonb(t) order by t.sequence),'[]') into kept from rpg_private.turns t
   where t.campaign_id=cid and t.status='committed' and jsonb_typeof(t.checkpoint->'takenBack')='object';
 result:=public.rpg_rewind_before_take_back_line(p_owner_id,cid,p_payload-'answerOperationId');

 select string_agg(quote_ident(a.attname),',' order by a.attnum),string_agg('x.'||quote_ident(a.attname),',' order by a.attnum)
   into cols,vals from pg_attribute a where a.attrelid='rpg_private.turns'::regclass and a.attnum>0 and not a.attisdropped;
 for rowdata in select value from jsonb_array_elements(kept) loop
   if not exists(select 1 from rpg_private.turns where campaign_id=cid and id=(rowdata->>'id')::uuid) then
     execute format('insert into rpg_private.turns(%s) overriding system value select %s from jsonb_populate_record(null::rpg_private.turns,$1) x',cols,vals) using rowdata;
   end if;
 end loop;
 if answer.id is null then return result; end if;

 select revision into rev from rpg_private.runtime_state where campaign_id=cid;
 words:=regexp_replace(btrim(coalesce(p_payload->>'note','')),'\s+',' ','g');
 if words='' then words:='«'||left(regexp_replace(btrim(coalesce(undone.input->>'input','')),'\s+',' ','g'),200)||'»'; end if;
 line:=case when (select language from public.rpg_campaigns where id=cid)='ru' then 'Отменено: ' else 'Taken back: ' end||words;
 rowdata:=(to_jsonb(answer)-'sequence')||jsonb_build_object('id',newid,
   'input',(answer.input-'timeline')||jsonb_build_object('operationId',newid,'expectedRevision',rev),
   'expected_revision',rev,'committed_revision',rev,'source',null,'lease_token',null,'lease_until',null,
   'narration',line,'visual_description','','proposal',null,'failure',null,'retryable',false,'created_at',now(),'updated_at',now(),
   'checkpoint',jsonb_build_object('plan',null,'checks','[]'::jsonb,'resolution',null,'narration',null,'usage','[]'::jsonb,
     'feedback',jsonb_build_object('narration',line),
     'takenBack',jsonb_build_object('answer',answer.id,'undone',undone.id,'line',line)));
 select string_agg(quote_ident(a.attname),',' order by a.attnum),string_agg('x.'||quote_ident(a.attname),',' order by a.attnum)
   into cols,vals from pg_attribute a where a.attrelid='rpg_private.turns'::regclass and a.attnum>0 and not a.attisdropped and a.attidentity='';
 execute format('insert into rpg_private.turns(%s) select %s from jsonb_populate_record(null::rpg_private.turns,$1) x',cols,vals) using rowdata;
 return result||jsonb_build_object('takenBackLine',jsonb_build_object('id',newid,'line',line));
end $$;

revoke all on function public.rpg_rewind_before_take_back_line(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.rpg_rewind(uuid,uuid,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.rpg_rewind(uuid,uuid,jsonb) to service_role;
end if; end $$;

commit;
