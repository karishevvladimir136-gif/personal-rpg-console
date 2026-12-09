import { BattlePreview } from "@/components/live2d/battle/battle-preview";
import { fightRounds, type Fight } from "@/lib/ui/preview/live2d-battle-fixture";
import { fightFeelPreview, fightFeelSteps } from "@/lib/fight/preview";

/** Synthetic battle previews: two scripted fights, round by round, sample records only.
 * ?fight=ford|lair&round=N&view=map|zones&lang=en|ru; FIGHT_FEEL_1: ?fight=ff1-goblins|ff1-boss|ff1-leader|ff1-wipe&round=<turn> */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  // FIGHT_FEEL_1 hook: ?fight=ff1-<goblins|boss|leader|wipe>&round=<turn> — a scripted fight's recorded state
  if (query.fight?.startsWith("ff1-")) {
    const name = query.fight.slice(4);
    const turn = Math.min(fightFeelSteps(name), Math.max(1, Number(query.round) || 1));
    const sample = fightFeelPreview(name, turn);
    if (sample) return <BattlePreview fight={`ff1-${name}`} round={turn} view={query.view === "zones" ? "zones" : "map"} lang={query.lang === "ru" ? "ru" : "en"} sample={sample} />;
  }
  const fight: Fight = query.fight === "lair" ? "lair" : "ford";
  const round = Math.min(fightRounds(fight), Math.max(1, Number(query.round) || 1));
  return <BattlePreview fight={fight} round={round} view={query.view === "zones" ? "zones" : "map"} lang={query.lang === "en" ? "en" : query.lang === "ru" ? "ru" : null} />;
}
