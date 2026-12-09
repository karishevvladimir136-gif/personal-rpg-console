-- MERGE_ROUND_3 decision 11 (docs/stages/MERGE_ROUND_3.md): the out-of-game question answered HTTP 409 on
-- PLAYTEST_MODEL_1's campaign. Rebuilt on the sandbox (a campaign made through the wizard's routes): the claim of an
-- out-of-game turn handed back its source without the timeline fence, and runTurn's claim check (requireClaimTimeline,
-- then requireSourceTimeline) refused it as «conflict» before any model call; the turn stayed pending.
-- The cause: a campaign made through the wizard has the World Logic takeover active (astra_takeover runtime
-- astra-primary-v1), and two older claim wrappers (migrations 202610060045 and 202610060046) guard their Astra-only branch
-- with «runtime_identity<>'astra-primary-v1' or not takeover». An out-of-game turn has no runtime identity (null), so the
-- guard is null, not true: the branch runs, puts the turn's stored source (never stamped) in place of the fenced one, and
-- the fence is gone. A test campaign without the takeover never reaches that branch, which is why fresh databases passed.
-- The fix, additive: the claim's source is stamped with the campaign's current timeline fence once more, as the outermost
-- step (timeline_stamp, the same stamp the fencing layer gives every answer; a stamped source is unchanged by it).
begin;

alter function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) rename to rpg_runtime_before_claim_fence;

create function public.rpg_runtime(p_owner_id uuid,p_campaign_id uuid,p_action text,
  p_payload jsonb default '{}',p_timeline jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=public.rpg_runtime_before_claim_fence(p_owner_id,p_campaign_id,p_action,p_payload,p_timeline);
 if p_action='claim' and jsonb_typeof(result)='object' and jsonb_typeof(result->'source')='object' then
   result:=jsonb_set(result,'{source}',rpg_private.timeline_stamp(result->'source',rpg_private.timeline_fence(p_campaign_id),false));
 end if;
 return result;
end $$;

revoke all on function public.rpg_runtime_before_claim_fence(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.rpg_runtime(uuid,uuid,text,jsonb,jsonb) to service_role;
end if; end $$;

commit;
