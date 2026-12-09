-- PLAY_4_LANDING_1 Part 1 item 4a (docs/stages/PLAY_4_LANDING_1.md): the World Library reads PDF, DOCX and EPUB sources.
-- The server extracts a file's text and keeps it as the source's text (original kind 'text', the digest of that text, as
-- every text source); the source keeps its own format. The compiler's first-draft check (wave3_compiler_passages,
-- 202609200012) read only TXT and Markdown; this replaces that one function with the same body and the three formats
-- added to its format check. Nothing else changes; no data is touched. Additive.
begin;

create or replace function rpg_private.wave3_compiler_passages(uid uuid,job jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare source jsonb; version_id text; part text; remaining integer:=(job#>>'{budget,maxUnits}')::integer/3;
 pos integer; units integer; total integer; eligible integer; processed integer; gaps jsonb; evidence jsonb:='[]'; coverage jsonb:='[]';
 trim_chars text:=' '||chr(9)||chr(10)||chr(11)||chr(12)||chr(13)||chr(160)||chr(5760)||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279);
begin
 for version_id in select jsonb_array_elements_text(job->'sourcePriority') loop
  source:=rpg_private.library_ref(uid,version_id,'source');
  perform rpg_private.assert(source#>>'{body,format}' in ('txt','md','pdf','docx','epub') and source#>>'{body,original,kind}'='text');
  pos:=0;total:=0;eligible:=0;processed:=0;gaps:='[]';
  for part in select (regexp_matches(source#>>'{body,original,text}',E'([^\\r\\n]+|[\\r\\n])','g'))[1] loop
   units:=rpg_private.wave3_utf16_length(part);
   if length(btrim(part,trim_chars))>0 then
    total:=total+1;
    if units<=4000 then
     eligible:=eligible+1;
     if remaining>0 then
      evidence:=evidence||jsonb_build_array(jsonb_build_object('excerpt',part,'authored',(source->'body') ? 'provenance','locator',
       jsonb_build_object('ownerId',uid,'sourceId',source->'id','sourceVersionId',version_id,'locator',jsonb_build_object('kind','text','value',pos||':'||(pos+units)),
        'digest',encode(sha256(convert_to(part,'UTF8')),'hex'),'visibility',source#>'{body,visibility}','knowledge',coalesce(source#>'{body,knowledge}','"source"'))));
      remaining:=remaining-1;processed:=processed+1;
     end if;
    end if;
   end if;
   pos:=pos+units;
  end loop;
  if eligible<>total then gaps:=gaps||'"Lines longer than 4,000 characters were preserved but not indexed."'::jsonb; end if;
  if processed<>eligible then gaps:=gaps||'"The explicit passage budget ended; remaining lines are preserved for another compilation."'::jsonb; end if;
  coverage:=coverage||jsonb_build_array(jsonb_build_object('sourceVersionId',version_id,'status',case when processed=total then 'complete' when processed>0 then 'partial' else 'unprocessed' end,'processedUnits',processed,'totalUnits',total,'gaps',gaps));
 end loop;
 return jsonb_build_object('evidence',evidence,'coverage',coverage);
end $$;

commit;
