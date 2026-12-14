-- One generation owns its canon, private pages and ready sheet. The existing
-- service-only RPC retains its privileges. A sheet-only save is no longer valid.
begin;
alter table rpg_private.world_sheets
 add column build_timeline jsonb,
 add column canon_revision integer;

create or replace function public.rpg_world_sheet(p_owner_id uuid, p_campaign_id uuid, p_action text, p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 w rpg_private.world_sheets%rowtype; ver integer; stale integer;
 doc public.rpg_documents%rowtype; doc_id uuid; prior text; saved jsonb;
 page_set jsonb; obsolete jsonb; expected text[]; supplied text[];
begin
 if p_owner_id is null or not exists(select 1 from rpg_private.owner_registry where user_id=p_owner_id)
   then raise exception 'rpg_forbidden' using errcode='42501'; end if;
 perform 1 from public.rpg_campaigns where id=p_campaign_id for update;
 if not found then raise exception 'rpg_not_found'; end if;

 if p_action='read' then
  perform rpg_private.fields(p_payload,'{}');
  return rpg_private.world_sheet_json(p_campaign_id);
 end if;

 -- A build begins: nothing while another is in flight, unless that one has been silent longer than the caller allows
 -- (a server that stopped mid-build) — then it is closed as failed and the new one starts.
 if p_action='begin' then
  perform rpg_private.fields(p_payload,array['trigger','staleSeconds']);
  perform rpg_private.assert(p_payload->>'trigger' in ('play','owner') and jsonb_typeof(p_payload->'staleSeconds')='number');
  stale:=(p_payload->>'staleSeconds')::integer;
  perform rpg_private.assert(stale between 60 and 86400);
  select * into w from rpg_private.world_sheets x where x.campaign_id=p_campaign_id and x.status='building' for update;
  if found then
   if w.started_at > now() - make_interval(secs => stale) then
    return rpg_private.world_sheet_json(p_campaign_id) || jsonb_build_object('started',false);
   end if;
   update rpg_private.world_sheets x set status='failed',job=x.job || jsonb_build_object('error','stale'),updated_at=now()
    where x.campaign_id=p_campaign_id and x.version=w.version;
  end if;
  select coalesce(max(x.version),0)+1 into ver from rpg_private.world_sheets x where x.campaign_id=p_campaign_id;
  if ver > 1 and p_payload->>'trigger'='play' then
   return rpg_private.world_sheet_json(p_campaign_id) || jsonb_build_object('started',false);
  end if;
  select d.revision into doc.revision from public.rpg_documents d
   where d.campaign_id=p_campaign_id and d.id=(rpg_private.world_sheet_json(p_campaign_id)->>'documentId')::uuid;
  insert into rpg_private.world_sheets(campaign_id,version,status,trigger,build_timeline,canon_revision)
   values(p_campaign_id,ver,'building',p_payload->>'trigger',rpg_private.timeline_fence(p_campaign_id),coalesce(doc.revision,0));
  return rpg_private.world_sheet_json(p_campaign_id) || jsonb_build_object('started',true);
 end if;

 if p_action='publish' then
  perform rpg_private.fields(p_payload,array['version','sheet','job','timeline','canon','pages']);
  perform rpg_private.assert(jsonb_typeof(p_payload->'version')='number');
  -- Check ownership of this build before the first side effect. Neither a
  -- timed-out worker nor a worker from a restored timeline can touch the game.
  select * into w from rpg_private.world_sheets x
   where x.campaign_id=p_campaign_id and x.version=(p_payload->>'version')::integer and x.status='building' for update;
  if not found or w.build_timeline is null or w.build_timeline is distinct from p_payload->'timeline'
   then raise exception 'rpg_conflict'; end if;
  perform rpg_private.timeline_assert(p_campaign_id,w.build_timeline);
  perform rpg_private.assert(jsonb_typeof(p_payload->'sheet')='object' and jsonb_typeof(p_payload->'job')='object'
    and (p_payload->'sheet'->>'version')='1' and jsonb_typeof(p_payload->'sheet'->'grid')='object'
    and jsonb_typeof(p_payload#>'{sheet,realms}')='array'
    and length(p_payload->>'sheet') <= 400000 and length(p_payload->>'job') <= 20000);
  perform rpg_private.fields(p_payload->'canon',array['title','body']);
  perform rpg_private.assert(jsonb_typeof(p_payload#>'{canon,title}')='string' and length(p_payload#>>'{canon,title}') between 1 and 200
    and jsonb_typeof(p_payload#>'{canon,body}')='string' and length(p_payload#>>'{canon,body}') between 1 and 200000
    and jsonb_typeof(p_payload->'pages')='array');

  -- The service supplies the new text only. The campaign selects the document
  -- and its revision. An archived document is the owner's decision.
  doc_id:=(rpg_private.world_sheet_json(p_campaign_id)->>'documentId')::uuid;
  select * into doc from public.rpg_documents d where d.campaign_id=p_campaign_id and d.id=doc_id for update;
  if coalesce(doc.revision,0) is distinct from w.canon_revision then raise exception 'rpg_conflict'; end if;
  if doc.id is null or (doc.status<>'archived' and (doc.body is distinct from p_payload#>>'{canon,body}'
     or doc.title is distinct from p_payload#>>'{canon,title}' or doc.status<>'canon')) then
   -- Use the existing owner-checked mutation, history, and canon-generation
   -- semantics, as in the service-role frame lifecycle. Restore on success;
   -- an exception rolls the transaction-local setting back with the writes.
   prior:=current_setting('request.jwt.claim.sub',true);
   perform set_config('request.jwt.claim.sub',p_owner_id::text,true);
   saved:=public.rpg_apply_mutation(gen_random_uuid(),'document.save',p_campaign_id,w.canon_revision,
     (p_payload->'canon')||jsonb_build_object('id',coalesce(doc.id,gen_random_uuid()),'status','canon'),
     w.build_timeline,'campaign');
   perform set_config('request.jwt.claim.sub',coalesce(prior,''),true);
   doc_id:=(saved->>'id')::uuid;
  end if;
  perform rpg_private.assert(doc_id is not null);

  -- Exactly the overview and a page per realm. Never accept arbitrary DM
  -- keys or remove non-atlas facts while pruning an earlier generation.
  select array_agg(k order by k) into expected from
    (select 'world_overview' k union all
     select 'world_realm_'||lower(r->>'id') from jsonb_array_elements(p_payload#>'{sheet,realms}') r) e;
  select array_agg(p->>'key' order by p->>'key'),
    jsonb_agg(jsonb_build_object('kind','fact','key',p->>'key','value',p->'value'))
    into supplied,page_set from jsonb_array_elements(p_payload->'pages') p;
  perform rpg_private.assert(supplied=expected and cardinality(supplied)=(select count(distinct k) from unnest(supplied) k)
    and not exists(select 1 from jsonb_array_elements(p_payload->'pages') p where jsonb_typeof(p->'value') is distinct from 'string'));
  select coalesce(jsonb_agg(jsonb_build_object('kind','fact','key',k)),'[]'::jsonb) into obsolete
   from rpg_private.dm_state s cross join lateral jsonb_object_keys(s.contents->'fact') k
   where s.campaign_id=p_campaign_id and left(k,12)='world_realm_' and not(k=any(supplied));
  perform public.rpg_dossier(p_owner_id,p_campaign_id,'private_notes',
   jsonb_build_object('requestId',gen_random_uuid(),'set',page_set,'remove',obsolete),w.build_timeline);

  update rpg_private.world_sheets x set status='ready',sheet=p_payload->'sheet',job=p_payload->'job',
    document_id=doc_id,updated_at=now()
   where x.campaign_id=p_campaign_id and x.version=w.version and x.status='building';
  if not found then raise exception 'rpg_conflict'; end if;
  return rpg_private.world_sheet_json(p_campaign_id);
 end if;

 if p_action='fail' then
  perform rpg_private.fields(p_payload,array['version','job']);
  perform rpg_private.assert(jsonb_typeof(p_payload->'version')='number' and jsonb_typeof(p_payload->'job')='object' and length(p_payload->>'job') <= 20000);
  update rpg_private.world_sheets x set status='failed',job=p_payload->'job',updated_at=now()
   where x.campaign_id=p_campaign_id and x.version=(p_payload->>'version')::integer and x.status='building';
  if not found then raise exception 'rpg_conflict'; end if;
  return rpg_private.world_sheet_json(p_campaign_id);
 end if;

 raise exception 'rpg_validation' using errcode='22023';
end $$;

commit;
