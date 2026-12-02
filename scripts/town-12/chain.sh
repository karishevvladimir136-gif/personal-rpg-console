#!/bin/bash
# TOWN_12 Part 2: the stated order — the three Haiku worlds at once (haiku-week-on-a, -on-b, -off-b), then opus-week-on
# with fable52-week-on. Each world runs in its own process through keyed.mjs (APP_OPENROUTER_API_KEY by name, every other
# APP_* and *_KEY removed), resumed from its save if it exits before its folder is written. Start it with every APP_* and
# *_KEY variable but APP_OPENROUTER_API_KEY removed. Logs: .town-12-work/live/<world>.log, chain.log.
#   scripts/town-12/chain.sh [haiku|claude|all]
cd "$(dirname "$0")/../.." || exit 1
export PATH=/opt/node24/bin:$PATH
L=.town-12-work/live
mkdir -p "$L"
say() { echo "$(date -u +%FT%TZ) $*" >> "$L/chain.log"; }
stopped() { [ -f "$L/STOP" ] || grep -q '"stopped": "' docs/runs/town-12-worlds/stage-ledger.json 2>/dev/null; }
loop() {
  local w=$1
  for i in $(seq 1 30); do
    [ -f "docs/runs/town-12-worlds/$w/summary.json" ] && break
    stopped && break
    echo "=== start $i $(date -u +%FT%TZ)" >> "$L/$w.log"
    node scripts/engine-town/keyed.mjs APP_OPENROUTER_API_KEY=APP_OPENROUTER_API_KEY -- node scripts/town-12/weeks.mjs run "$w" >> "$L/$w.log" 2>&1
    echo "=== exit $? $(date -u +%FT%TZ)" >> "$L/$w.log"
    [ -f "docs/runs/town-12-worlds/$w/summary.json" ] && break
    sleep 30
  done
  say "end $w"
}
phase=${1:-all}
if [ "$phase" = haiku ] || [ "$phase" = all ]; then
  say "phase 1: haiku-week-on-a, haiku-week-on-b, haiku-week-off-b"
  loop haiku-week-on-a & sleep 5; loop haiku-week-on-b & sleep 5; loop haiku-week-off-b & wait
fi
stopped && { say "stage stopped; chain ends"; exit 0; }
if [ "$phase" = claude ] || [ "$phase" = all ]; then
  say "phase 2: opus-week-on, fable52-week-on"
  loop opus-week-on & sleep 5; loop fable52-week-on & wait
fi
say "chain end"
