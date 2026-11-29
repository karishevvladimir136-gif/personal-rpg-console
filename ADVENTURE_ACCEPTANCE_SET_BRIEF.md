# Adventure Acceptance Set — future evaluation design

**Owner-directed specification only; not implemented, frozen or executed.** Starting accepted main: `1179991377bda1e2ae363b9048b96850a9a4caa2`. This separate future evaluation family covers bounded Adventures inside continuous Campaigns, as defined in [MASTER_SPEC §47](MASTER_SPEC.md#47-world-campaign-and-adventure-product-contract). It adds no fixture, runner, prompt, provider request, gameplay UI, migration or evaluation result. [Development Plan](DEVELOPMENT_PLAN.md#future-adventure-v1-and-adventure-acceptance-harness-v1) describes only a possible later separately authorized wave.

## Existing authority and frozen Mega DM evidence

Preserve the existing Mega DM v1 48-scene campaign, frozen Craft/source/Character fixtures, rubric, diagnostic samples, completed v4/v5 quality comparisons and historical journals/reveal mappings unchanged. [Fixture documentation](test-fixtures/mega-dm/README.md), [two-stage evaluation philosophy](docs/archive/MEGA_DM_LIVING_SMOKE_PLAN.md) and [owner closure/limits](docs/archive/MEGA_DM_V1_CLOSURE.md) remain their existing records; they are not reopened by this brief. Adventure acceptance complements that benchmark rather than unfreezing it or treating its owner preference as proof of Adventure quality.

Keep one primary DM and the same Model Runtime/requester, production plan/parser/authority path, deterministic resolution, narration bridge and state settlement where applicable. No evaluation-specific direct state patcher, second reward/inventory/Memory store or parallel provider stack. A future isolated quality path preserves exact original plan and final narration separately. A playtest's canonical or detached behavior must be declared and enforced; evaluation does not receive extra tools, private truth or mutation privileges.

## Initial intended scenarios

These are scenario specifications, not generated/frozen fixtures or imported campaigns. Future implementation must ground exact state/locations/Actors, authoritative capabilities, possessions, knowledge and source versions before freezing; missing consequential facts remain unknown. Do not encode the desired answer or one required route into scene facts.

| Scenario | Basis | Main coverage |
| --- | --- | --- |
| A · The Mysterious Letter — Low Tier | Fresh/low-level or equivalently low-power hero; 3–5h target | Hook, investigation, supported low-tier danger, choices, pacing, satisfying reward and story completion. |
| B · The Mysterious Letter — High Tier | Same World and similar premise; an established high-power hero with genuinely different abilities/equipment/history | Tier-sensitive threats, solutions, social context, competence, stakes, world reaction, equipment/reward significance and consequence scale. Mere enemy HP/damage inflation is inadequate. |
| C · The Merchant's Vault | Free-form burglary/infiltration with structured location, merchant/possessions and supported secured-object facts | Planning, stealth/social/magic/force alternatives as supported, containers, arbitrary search, creative physical plans, contextual stable loot, stolen provenance, merchant/economic limits and durable consequences. |

Open-ended sandbox remains valid; these bounded scenarios do not define the only stories the DM may run. Low/high labels are profile-relative, not mandatory XP/HP/class ontology. A fixture must freeze actual Party Power, active profile/version, World Anchored/Adaptive/Hybrid policy, deadline policy, known facts, exact starting checkpoint and state identity. Both tiers use the same World basis without sharing their campaign-private continuity.

Later scenarios may cover additional capabilities, but the first family stays bounded to these three. Freeze versions/digests, acceptance/redlines, supported operations, deterministic/check inputs and the evaluation request envelope before any separately authorized live use. Stop conditions, exact requested/actual model/tier/reasoning, cost/attempt budgets, no-fallback/no-retry-for-better-sample policy and human review boundaries must be declared in that future plan. A change after seeing samples creates a new fixture/evaluation version; no rewrite of weak or stopped evidence.

## Deterministic and structural acceptance

Future deterministic/disposable checks establish authority guarantees only where supported policy exists:

- Owner/campaign isolation and spoiler safety even within one World; exact hero/party state and positive Actor knowledge. Private motives, hidden properties, future sources and another Campaign's secrets cannot enter player projections or impossible NPC knowledge.
- Canon Adventures use the same Campaign progression/resources/possessions/history across sandbox and multiple Adventures, without an Adventure-local copy. New Hero creates one lightweight Campaign continuity. Detached snapshot branches never mutate canonical/sibling state or import their future receipts back.
- Correct inventory/storage/resource arithmetic and atomic transfer/payment/effect settlement. Quest Rewards retain the existing Reward Package/source-entitlement authority; refresh/retry/crash/lost response/duplicate callback cannot reward twice.
- Stable loot materialization and depletion: discovery differs from taking/owning/using; duplicate search/load cannot reroll a chest or refill a looted vault. Established possessions/contents remain fixed except normal causally validated Events. Forks inherit committed content/history but isolate later effects.
- Stolen/legitimate provenance and merchant acceptance/funds/capacity/availability; value is not guaranteed full-price liquidity. Unknown powers/curses/true provenance are not exposed through inventory, price estimates or disabled controls.
- Trusted profile reward ceilings/floors, artifact prerequisites/limited usable power and progression Off/zero-track behavior where those policies are actually implemented. Narrative proposal or rarity alone cannot grant mechanics; unsupported scope pauses.
- Critical-item loss has supported coherent consequences/recovery where required, never technical state corruption, silent respawn or duplicate critical objects. Salvage is profile/world bounded, not universal corpse farming or broad crafting.
- Exact save/load/timeline/manifest/source membership, idempotency/leases/CAS, immutable owner corrections and no reroll of recorded checks. Legacy campaigns/saves remain readable without fabricated World/Adventure history.
- Free-form intent can use supported alternatives beyond convenience buttons. Unsupported physical precision/mechanics remain honest rather than being forced into a successful state change.

Passing these checks does not establish compelling prose, complete physical causality, official D&D support, universal simulation correctness or satisfying play. Failures report a concrete authority/compatibility defect, not a creative preference score.

## DM quality and owner playtest acceptance

Judge qualitative dimensions separately with evidence/excerpts and owner experience; leave unavailable observations unknown:

- Hook quality, pacing and approximate requested-duration discipline.
- Agency, alternate solutions, tier awareness and creative-action handling.
- Exploration, NPC/companion quality and challenge variety.
- Reward satisfaction, equipment relevance, loot plausibility and economic credibility.
- Setup/payoff, climax, resolution, consequences and desire to continue the same continuity.

Redlines include railroaded single solutions, universal level matching, meaningless major reward without justified payoff, unjustified game-breaking usable reward, arbitrary loot contradicting established state, rejecting creativity solely for lack of a button, hidden knowledge leakage, forced combat without causal reason, indefinite stalling before payoff and an artificial hard-timer rush. Privacy/agency/authority failures remain hard failures, not tradeoffs compensated by prettier narration. World Anchored may legitimately allow danger or easy victories; it does not promise balanced combat everywhere.

No automated universal “DM score,” aggregate winner or model answer as ground truth. Deterministic safety and owner qualitative acceptance are separate gates. A finite successful sample cannot prove long-campaign quality; a safe pause may establish restraint while leaving causal/creative quality inconclusive. Model comparison, if later authorized, holds fixture/context/stages and other variables fixed, preserves blind narration review and separate technical originals, and reports sample limits rather than silently replacing poor output.

## Future owner-play evaluation path

**Start Evaluation Adventure → play as normal RPG → End Adventure → short review.** The owner chooses an explicitly isolated/synthetic continuity or another separately authorized scope; it must not silently import real/private campaign data. The ordinary free-text composer and existing authoritative state path remain in use. Ending an evaluation records the declared outcome; it does not fabricate a win, grant rewards, roll back canon or erase unresolved consequences.

Possible review questions:

- Did it feel complete?
- Was pacing too slow, right or too rushed?
- Did choices matter?
- Was challenge appropriate?
- Were rewards satisfying?
- Best moment?
- Biggest problem?

Factual telemetry may record scene count, actual play duration, combat/social/exploration mix, committed rewards and progression when measurable. Actual duration is not fictional-time advancement or an enforcement timer; unsupported classifications remain unknown. Telemetry must not disclose private state or replace owner judgment. No telemetry schema, collector, UI or owner playtest is implemented here.

## Review and implementation boundary

After acceptance of this spec patch, separately authorized **Lane A — Adventure V1 + Adventure Acceptance Harness V1** may deliver the minimum continuity semantics, Existing/New Hero, canon/detached boundaries, pacing/setup, three independently frozen scenarios, supported structural checks and owner review record. Its scope and evaluation contracts above remain unchanged. [The next-wave sequencing](DEVELOPMENT_PLAN.md#shared-integration-and-first-owner-playtest) pairs it with Lane B — Media V1 under one Lead/Integrator: real FRAME and its gate before VIDEO, followed by the first owner Adventure playtest with optional selected media. That playtest target is not a new frozen scenario, answer key or scripted route. Scope must enumerate which container/loot/reward policies actually exist; broad crafting, a full procedural loot simulator or new mechanics are not implied by scenario C.

Automatic Living World propagation, complex chronology synchronization, D2B, real images, 2D rendering, EXPLORE, VIDEO, new provider architecture, agent swarms, real imports, live model calls and deployment remain outside this documentation task. No implementation/evaluation is started by approving the concept; stop for owner review.
