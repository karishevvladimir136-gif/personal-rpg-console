// WORLD_1 Part 2 item 4: the world sheet is built FROM THE PACK — the World Library's compiled pack of the owner's
// sources (src/lib/world-library: entities and claims with evidence, contradictions, unknowns). This reads out of a
// pack what the sheet must keep: realms and their capitals, named places, rivers, powers and legends, by the names
// the sources use; and every contradiction between sources that touches them — as a dispute the owner is shown, never
// settled here. No second loader: the pack is the only way the owner's documents reach the sheet. Pure.
import type { PackBody, PackClaim, PackEntity } from "../world-library/types.ts";
import type { WorldFixed } from "./assemble.ts";
import type { WorldDispute } from "./sheet.ts";

export type PackFacts = {
  fixed: Omit<WorldFixed, "partyAt">;
  /** What the sources say, entity by entity, for the model to read (the wording of the claims, clipped). */
  text: string;
  /** Counts for the job's log and the report (never the content). */
  counts: { entities: number; claims: number; realms: number; places: number; disputes: number };
};

const lower = (value: string) => value.trim().toLocaleLowerCase();
/** The value of a `key: value` claim (the local compiler keeps the whole line as the claim's text). */
export const claimValue = (claim: Pick<PackClaim, "text">) => claim.text.replace(/^\s*[\p{L}\p{N}_ -]{1,80}:\s*/u, "").trim();
const KIND_WORDS = {
  realm: ["realm", "kingdom", "duchy", "empire", "republic", "league", "march", "principality", "country", "nation", "королевство", "княжество", "империя", "республика", "держава", "страна"],
  river: ["river", "stream", "река"],
  place: ["city", "town", "village", "port", "fortress", "castle", "ruin", "site", "capital", "город", "село", "деревня", "порт", "крепость", "руины", "столица"],
  power: ["god", "goddess", "power", "deity", "saint", "spirit", "бог", "богиня", "сила", "божество", "дух"],
  legend: ["legend", "myth", "tale", "легенда", "миф", "предание"],
} as const;
const CAPITAL_KEYS = ["capital", "seat", "столица"];
const REALM_KEYS = ["realm", "in", "lies in", "within", "kingdom", "country", "в", "королевство", "страна"];
const KIND_KEYS = ["kind", "type", "is", "вид", "тип"];

/** What a pack fixes for the sheet. `sourcePriority` decides which of two disputing sources is drawn meanwhile. */
export function packFacts(pack: PackBody): PackFacts {
  // the compiler keeps one entity per source; the same name and kind is one thing here
  const groups = new Map<string, { name: string; kind: PackEntity["kind"]; ids: Set<string>; aliases: Set<string> }>();
  for (const entity of pack.entities) {
    const key = `${entity.kind}:${lower(entity.name)}`;
    const group = groups.get(key) ?? { name: entity.name, kind: entity.kind, ids: new Set<string>(), aliases: new Set<string>() };
    group.ids.add(entity.id); entity.aliases.forEach((alias) => group.aliases.add(alias));
    groups.set(key, group);
  }
  const rank = (claim: PackClaim) => { const at = pack.sourcePriority.indexOf(claim.evidence[0]?.sourceVersionId ?? ""); return at < 0 ? pack.sourcePriority.length : at; };
  const claimsOf = (group: { ids: Set<string> }) => pack.claims.filter((claim) => group.ids.has(claim.subjectId) && claim.predicate !== "source_statement" && claim.predicate !== "alias").sort((a, b) => rank(a) - rank(b));
  const entityName = new Map(pack.entities.map((entity) => [entity.id, entity.name]));
  const disputes: WorldDispute[] = [];
  /** The value the sheet draws for a field: the owner's resolution when it names one of the values, else the
   * higher-priority source's — and a dispute for the owner while the pack holds an unresolved contradiction. */
  const valueOf = (group: { name: string; ids: Set<string> }, keys: readonly string[]): string | null => {
    const claims = claimsOf(group).filter((claim) => keys.includes(claim.predicate) || (claim.structure?.kind === "geography" && keys.some((key) => claim.predicate.includes(key))));
    if (!claims.length) return null;
    const value = (claim: PackClaim) => (claim.structure && "objectId" in claim.structure ? entityName.get(claim.structure.objectId) ?? claimValue(claim) : claimValue(claim));
    const values = [...new Set(claims.map(value).filter(Boolean))];
    if (!values.length) return null;
    const ids = new Set(claims.map((claim) => claim.id));
    const contradiction = pack.contradictions.find((row) => row.claimIds.some((id) => ids.has(id)));
    const resolved = contradiction?.status === "resolved" ? values.find((row) => lower(row) === lower(contradiction.resolution ?? "")) ?? null : null;
    const used = resolved ?? values[0];
    if (values.length > 1 && !resolved) disputes.push({ subject: group.name, field: claims[0].predicate, used, others: values.filter((row) => row !== used), contradictionId: contradiction?.id ?? null });
    return used;
  };
  const wordsOf = (value: string) => lower(value).split(/[^\p{L}]+/u).filter(Boolean);
  const kindOf = (group: { name: string; kind: PackEntity["kind"]; ids: Set<string> }): keyof typeof KIND_WORDS | null => {
    const said = wordsOf(claimsOf(group).filter((claim) => KIND_KEYS.includes(claim.predicate)).map(claimValue).join(" "));
    for (const kind of ["legend", "power", "river", "realm", "place"] as const) if ((KIND_WORDS[kind] as readonly string[]).some((word) => said.includes(word))) return kind;
    if (group.kind === "location" && wordsOf(group.name).some((word) => (KIND_WORDS.river as readonly string[]).includes(word))) return "river";
    return null;
  };

  const realms: PackFacts["fixed"]["realms"] = [], places: PackFacts["fixed"]["places"] = [], rivers: string[] = [], powers: string[] = [], legends: string[] = [];
  const all = [...groups.values()];
  const locations = all.filter((group) => group.kind === "location");
  for (const group of locations) {
    const kind = kindOf(group), capital = valueOf(group, CAPITAL_KEYS);
    if (capital || kind === "realm") realms.push({ name: group.name, capital });
  }
  const isRealm = (name: string) => realms.some((realm) => lower(realm.name) === lower(name));
  for (const group of locations) {
    if (isRealm(group.name)) continue;
    const kind = kindOf(group);
    if (kind === "river") { rivers.push(group.name); continue; }
    if (kind === "legend" || kind === "power") continue;
    const within = valueOf(group, REALM_KEYS);
    const realm = within ? realms.find((row) => lower(within).includes(lower(row.name)))?.name ?? null : null;
    if (kind === "place" || realm || realms.some((row) => row.capital && lower(row.capital) === lower(group.name))) places.push({ name: group.name, realm });
  }
  for (const realm of realms) if (realm.capital && !places.some((place) => lower(place.name) === lower(realm.capital!))) places.push({ name: realm.capital, realm: realm.name });
  for (const group of all) {
    const kind = kindOf(group);
    if (kind === "power" && !powers.includes(group.name)) powers.push(group.name);
    if (kind === "legend" && !legends.includes(group.name)) legends.push(group.name);
  }
  // contradictions the sheet's own fields did not touch are still the owner's to see when they are about a place or a realm
  for (const row of pack.contradictions) {
    if (row.status !== "unresolved" || disputes.some((dispute) => dispute.contradictionId === row.id)) continue;
    const claims = row.claimIds.map((id) => pack.claims.find((claim) => claim.id === id)).filter((claim): claim is PackClaim => !!claim);
    const subject = entityName.get(claims[0]?.subjectId ?? "");
    if (!subject || claims.length < 2 || !locations.some((group) => group.ids.has(claims[0].subjectId))) continue;
    const ordered = [...claims].sort((a, b) => rank(a) - rank(b));
    disputes.push({ subject, field: ordered[0].predicate, used: claimValue(ordered[0]), others: [...new Set(ordered.slice(1).map(claimValue))], contradictionId: row.id });
  }

  const lines: string[] = [];
  for (const group of all) {
    const claims = claimsOf(group);
    if (!claims.length) continue;
    lines.push(`${group.name} (${group.kind}${group.aliases.size ? `; also called ${[...group.aliases].join(", ")}` : ""}):`);
    for (const claim of claims.slice(0, 14)) lines.push(`  - ${claim.text.trim().slice(0, 300)}`);
  }
  return { fixed: { realms: realms.slice(0, 7), places: places.slice(0, 30), rivers: rivers.slice(0, 10), powers: powers.slice(0, 8), legends: legends.slice(0, 5), disputes },
    text: lines.join("\n").slice(0, 24_000), counts: { entities: all.length, claims: pack.claims.length, realms: realms.length, places: places.length, disputes: disputes.length } };
}

/** Several packs bound to one campaign: their facts side by side (earlier packs first; a name is kept once). */
export function mergePackFacts(list: readonly PackFacts[]): PackFacts | null {
  if (!list.length) return null;
  const first = <T>(rows: T[], key: (row: T) => string) => rows.filter((row, i) => rows.findIndex((other) => lower(key(other)) === lower(key(row))) === i);
  return {
    fixed: { realms: first(list.flatMap((row) => row.fixed.realms), (row) => row.name).slice(0, 7), places: first(list.flatMap((row) => row.fixed.places), (row) => row.name).slice(0, 30),
      rivers: first(list.flatMap((row) => row.fixed.rivers), (row) => row).slice(0, 10), powers: first(list.flatMap((row) => row.fixed.powers), (row) => row).slice(0, 8),
      legends: first(list.flatMap((row) => row.fixed.legends), (row) => row).slice(0, 5), disputes: list.flatMap((row) => row.fixed.disputes) },
    text: list.map((row) => row.text).join("\n").slice(0, 24_000),
    counts: { entities: list.reduce((sum, row) => sum + row.counts.entities, 0), claims: list.reduce((sum, row) => sum + row.counts.claims, 0), realms: list.reduce((sum, row) => sum + row.counts.realms, 0),
      places: list.reduce((sum, row) => sum + row.counts.places, 0), disputes: list.reduce((sum, row) => sum + row.counts.disputes, 0) },
  };
}
