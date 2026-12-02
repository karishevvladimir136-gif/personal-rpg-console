// ENGINE_2D_3A Part 3 item 9: a fresh D&D campaign as synthetic records — «the Saltreach», a coast — written by the
// session from place *kinds* only (not Greywater, not the owner's worlds): a harbour town, a fishing village in a cove,
// a forest road, a ruined watchtower, a smugglers' camp, a sea cave; the two settlements with places of their own. The
// roles are written as a DM's region prep would write them, before reading the kind map's word lists, so the places
// that fall to `other` name the words the map has still to learn. Each of the six places has a scene sheet (features
// with shapes and states, the weather, people) and hotspots; the region prep has where/look words and five routes.
// Built per language; read at runtime only; no picture is drawn here.
import { createCampaignSettings } from "../../campaign-settings.ts";
import type { CampaignSnapshot, Entity, Location } from "../../persistence/contracts.ts";
import type { MapPlacement } from "../../map/placement-contracts.ts";
import type { FeatureShape, FeatureState, Poi, PoiKind, RegionMap, RegionPrep, SceneSheet, SceneWeather, SheetFeatureKind } from "../../live2d/contracts.ts";

export const COAST_CAMPAIGN_ID = "7c7c7c7c-0000-4000-8000-000000000001";
const id = (n: number) => `7c7c7c7c-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 2, 9, minute)).toISOString();
const row = (n: number) => ({ id: id(n), campaign_id: COAST_CAMPAIGN_ID, revision: 1, updated_at: at(0) });

export type CoastPlace = "gullhaven" | "hollow" | "pinewood" | "watch" | "camp" | "bells";
export const COAST_PLACES: CoastPlace[] = ["gullhaven", "hollow", "pinewood", "watch", "camp", "bells"];
export const COAST_IDS = {
  hero: id(10), oake: id(11), wenna: id(12), crow: id(13), sela: id(14),
  gullhaven: id(50), hollow: id(51), pinewood: id(52), watch: id(53), camp: id(54), bells: id(55), anchor: id(56), world: id(57),
  quay: id(60), tavern: id(61), saltmarket: id(62), lantern: id(63), harbourmaster: id(64), seagate: id(65),
  netloft: id(70), smokehouse: id(71), shrine: id(72), slipway: id(73),
};
const I = COAST_IDS;
type L = "ru" | "en";
const t = (language: L, ru: string, en: string) => (language === "ru" ? ru : en);

const NAMES: Record<Exclude<keyof typeof I, "hero" | "oake" | "wenna" | "crow" | "sela">, [string, string]> = {
  world: ["Западное побережье", "the Western Shore"], anchor: ["Солёный край", "the Saltreach"],
  gullhaven: ["Чаячья гавань", "Gullhaven"], hollow: ["Рассольная лощина", "Brine Hollow"], pinewood: ["Сосновая дорога", "the Pinewood Road"],
  watch: ["Старый дозор", "the Old Watch"], camp: ["Лагерь контрабандистов", "the Smugglers' Camp"], bells: ["Утонувшие колокола", "the Drowned Bells"],
  quay: ["Рыбная пристань", "the Fish Quay"], tavern: ["«Чайка и якорь»", "the Gull and Anchor"], saltmarket: ["Солёный рынок", "the Saltmarket"],
  lantern: ["Фонарная башня", "the Lantern Tower"], harbourmaster: ["Дом начальника гавани", "the Harbourmaster's House"], seagate: ["Морские ворота", "the Sea Gate"],
  netloft: ["Сетевой чердак", "the Net Loft"], smokehouse: ["Коптильня", "the Smokehouse"], shrine: ["Святилище приливов", "the Shrine of the Tides"],
  slipway: ["Стапель", "the Slipway"],
};
const name = (key: keyof typeof NAMES, language: L) => NAMES[key][language === "ru" ? 0 : 1];

type F = { key: string; kind: SheetFeatureKind; ru: string; en: string; noteRu: string; noteEn: string; x: number; y: number; mustShow?: boolean; state?: FeatureState; shape?: FeatureShape; target?: keyof typeof I };
type P = { who: "oake" | "wenna" | "crow" | "sela"; at: string; x: number; y: number };
type PlaceFixture = { role: string; weather: SceneWeather; timeOfDay: string; light: [string, string]; summary: [string, string]; crowded: boolean; never: [string, string][]; features: F[]; people: P[] };

export const COAST: Record<CoastPlace, PlaceFixture> = {
  gullhaven: {
    role: "harbour town", weather: "overcast", timeOfDay: "day", crowded: true,
    summary: ["Набережная Чаячьей гавани: каменные Морские ворота к пристани, рыбный прилавок, бочки, фонарный столб, стойка для сетей, ступени к воде.",
      "The harbour street of Gullhaven: the stone Sea Gate to the quay, a fish stall, barrels, a lamp post, a net rack, steps down to the water."],
    light: ["серый дневной свет под облаками; фонарь не горит", "grey daylight under cloud; the lamp is not lit"],
    never: [["корабль у самой стены", "a ship against the wall"], ["пушки", "cannons"]],
    features: [
      { key: "sea-gate", kind: "exit", ru: "Морские ворота", en: "Sea Gate", noteRu: "Арка на Рыбную пристань.", noteEn: "The arch to the Fish Quay.", x: 0.18, y: 0.26, mustShow: true, state: "open", shape: "gate", target: "quay" },
      { key: "fish-stall", kind: "object", ru: "Рыбный прилавок", en: "Fish stall", noteRu: "Треска и сельдь на льду.", noteEn: "Cod and herring on ice.", x: 0.46, y: 0.55, mustShow: true, shape: "counter" },
      { key: "barrels", kind: "object", ru: "Бочки с солью", en: "Salt barrels", noteRu: "Соль для засолки.", noteEn: "Salt for the curing.", x: 0.68, y: 0.62, shape: "barrel" },
      { key: "lamp-post", kind: "object", ru: "Фонарный столб", en: "Lamp post", noteRu: "Масляный фонарь на железном столбе.", noteEn: "An oil lamp on an iron post.", x: 0.33, y: 0.40, state: "unlit", shape: "post" },
      { key: "net-rack", kind: "feature", ru: "Стойка для сетей", en: "Net rack", noteRu: "Сети сохнут на жердях.", noteEn: "Nets drying on poles.", x: 0.82, y: 0.42, shape: "rack" },
      { key: "water-steps", kind: "exit", ru: "Ступени к воде", en: "Steps to the water", noteRu: "Скользкие каменные ступени.", noteEn: "Slick stone steps.", x: 0.60, y: 0.92, shape: "stairs", target: "pinewood" },
    ],
    people: [{ who: "oake", at: "fish-stall", x: 0.50, y: 0.62 }],
  },
  hollow: {
    role: "fishing village", weather: "fog", timeOfDay: "morning", crowded: false,
    summary: ["Рассольная лощина в бухте под утёсами: просмолённые домики, сети на вешалах, перевёрнутая лодка, костёр под котлом, колодец.",
      "Brine Hollow in a cove under the cliffs: tarred cottages, nets on racks, an upturned boat, a fire under a cauldron, a well."],
    light: ["утренний туман; костёр под котлом горит", "morning fog; the fire under the cauldron is burning"],
    never: [["пристань с кораблями", "a harbour with ships"], ["каменные дома", "stone houses"]],
    features: [
      { key: "cottage-door", kind: "entrance", ru: "Дверь Венны", en: "Wenna's door", noteRu: "Низкая дверь в просмолённой стене.", noteEn: "A low door in a tarred wall.", x: 0.30, y: 0.24, mustShow: true, state: "closed", shape: "door" },
      { key: "net-racks", kind: "feature", ru: "Вешала для сетей", en: "Net racks", noteRu: "Длинные жерди с сетями.", noteEn: "Long poles hung with nets.", x: 0.70, y: 0.38, mustShow: true, shape: "rack" },
      { key: "cauldron-fire", kind: "object", ru: "Костёр под котлом", en: "Cauldron fire", noteRu: "Варят смолу.", noteEn: "Pitch on the boil.", x: 0.46, y: 0.58, state: "burning", shape: "fire" },
      { key: "well", kind: "feature", ru: "Колодец", en: "Well", noteRu: "Каменный колодец с воротом.", noteEn: "A stone well with a windlass.", x: 0.16, y: 0.62, shape: "well" },
      { key: "upturned-boat", kind: "object", ru: "Перевёрнутая лодка", en: "Upturned boat", noteRu: "Днище в заплатах.", noteEn: "Its hull is patched.", x: 0.80, y: 0.74 },
      { key: "dune-track", kind: "exit", ru: "Тропа через дюны", en: "Track over the dunes", noteRu: "К лагерю, говорят.", noteEn: "To the camp, they say.", x: 0.96, y: 0.30, target: "camp" },
    ],
    people: [{ who: "wenna", at: "net-racks", x: 0.64, y: 0.46 }],
  },
  pinewood: {
    role: "forest road", weather: "clear", timeOfDay: "afternoon", crowded: false,
    summary: ["Сосновая дорога: песчаный тракт под высокими соснами, межевой камень, поваленный ствол, телега дровосека, указатель на развилке.",
      "The Pinewood Road: a sandy track under tall pines, a milestone, a fallen trunk, a woodcutter's cart, a signpost at the fork."],
    light: ["солнце сквозь сосны", "sun through the pines"],
    never: [["дома", "houses"], ["река", "a river"]],
    features: [
      { key: "pines", kind: "feature", ru: "Сосны", en: "Pines", noteRu: "Высокие, смолистые.", noteEn: "Tall and resinous.", x: 0.14, y: 0.34, shape: "tree" },
      { key: "milestone", kind: "object", ru: "Межевой камень", en: "Milestone", noteRu: "«Гавань — 4».", noteEn: "Four miles to the harbour.", x: 0.40, y: 0.64, mustShow: true, shape: "stone" },
      { key: "fallen-trunk", kind: "feature", ru: "Поваленный ствол", en: "Fallen trunk", noteRu: "Лежит поперёк обочины.", noteEn: "Across the verge.", x: 0.72, y: 0.70, shape: "wall" },
      { key: "woodcart", kind: "object", ru: "Телега дровосека", en: "Woodcutter's cart", noteRu: "Гружёная хворостом.", noteEn: "Loaded with brushwood.", x: 0.84, y: 0.50, mustShow: true, shape: "cart" },
      { key: "signpost", kind: "object", ru: "Указатель", en: "Signpost", noteRu: "Две стрелки: к гавани и к бухте.", noteEn: "Two arms: the harbour and the cove.", x: 0.56, y: 0.42, mustShow: true, shape: "post" },
      { key: "road-harbour", kind: "exit", ru: "Дорога в гавань", en: "Road to the harbour", noteRu: "На запад.", noteEn: "West.", x: 0.04, y: 0.70, target: "gullhaven" },
      { key: "track-cove", kind: "exit", ru: "Тропа к бухте", en: "Track to the cove", noteRu: "Вниз, на юг.", noteEn: "Down, south.", x: 0.60, y: 0.96, target: "hollow" },
    ],
    people: [],
  },
  watch: {
    role: "ruined watchtower", weather: "rain", timeOfDay: "dusk", crowded: false,
    summary: ["Старый дозор на утёсе: пустая дверь башни, обрушенная лестница, сигнальная корзина, груда камней, стена с бойницами.",
      "The Old Watch on the cliff: the tower's empty doorway, a broken stair, the beacon basket, a pile of fallen stones, a wall with arrow slits."],
    light: ["сумерки под дождём; корзина не горит", "dusk in the rain; the beacon is not lit"],
    never: [["целая крыша", "a whole roof"], ["стража", "guards"]],
    features: [
      { key: "tower-door", kind: "entrance", ru: "Дверь башни", en: "Tower doorway", noteRu: "Двери нет, проём пуст.", noteEn: "No door; the opening is empty.", x: 0.44, y: 0.26, mustShow: true, state: "open", shape: "door" },
      { key: "broken-stair", kind: "feature", ru: "Обрушенная лестница", en: "Broken stair", noteRu: "Половины ступеней нет.", noteEn: "Half the steps are gone.", x: 0.80, y: 0.30, state: "broken", shape: "stairs" },
      { key: "beacon", kind: "object", ru: "Сигнальная корзина", en: "Beacon basket", noteRu: "Железная корзина на шесте.", noteEn: "An iron basket on a pole.", x: 0.62, y: 0.52, mustShow: true, state: "unlit", shape: "fire" },
      { key: "fallen-stones", kind: "feature", ru: "Груда камней", en: "Fallen stones", noteRu: "Из верхнего яруса.", noteEn: "From the upper storey.", x: 0.24, y: 0.66, shape: "stone" },
      { key: "slit-wall", kind: "feature", ru: "Стена с бойницами", en: "Wall with arrow slits", noteRu: "Обращена к морю.", noteEn: "It faces the sea.", x: 0.10, y: 0.30, shape: "wall" },
      { key: "cliff-path", kind: "exit", ru: "Тропа по утёсу", en: "Cliff path", noteRu: "Обратно в гавань.", noteEn: "Back to the harbour.", x: 0.50, y: 0.96, target: "gullhaven" },
    ],
    people: [],
  },
  camp: {
    role: "smugglers' camp", weather: "overcast", timeOfDay: "night", crowded: false,
    summary: ["Лагерь контрабандистов в дюнах: яма для костра, ящики и бочонки под парусиной, навес из плавника, дозорный шест.",
      "The Smugglers' Camp in the dunes: a fire pit, crates and kegs under sailcloth, a lean-to of driftwood, a lookout pole."],
    light: ["ночь; костёр в яме горит", "night; the fire in the pit is burning"],
    never: [["палатки армии", "army tents"], ["лошади", "horses"]],
    features: [
      { key: "fire-pit", kind: "feature", ru: "Яма для костра", en: "Fire pit", noteRu: "Обложена камнями.", noteEn: "Ringed with stones.", x: 0.48, y: 0.58, mustShow: true, state: "burning", shape: "fire" },
      { key: "crates", kind: "object", ru: "Ящики под парусиной", en: "Crates under sailcloth", noteRu: "Без клейм.", noteEn: "No marks on them.", x: 0.78, y: 0.46, mustShow: true, shape: "crate" },
      { key: "kegs", kind: "object", ru: "Бочонки", en: "Kegs", noteRu: "Бренди, судя по запаху.", noteEn: "Brandy, by the smell.", x: 0.86, y: 0.64, shape: "barrel" },
      { key: "lean-to", kind: "feature", ru: "Навес из плавника", en: "Driftwood lean-to", noteRu: "Под ним постели.", noteEn: "Bedrolls beneath it.", x: 0.20, y: 0.40, shape: "wall" },
      { key: "lookout", kind: "object", ru: "Дозорный шест", en: "Lookout pole", noteRu: "С тряпкой-флажком.", noteEn: "With a rag for a flag.", x: 0.62, y: 0.30, shape: "post" },
      { key: "dune-path", kind: "exit", ru: "Тропа в лощину", en: "Path to the Hollow", noteRu: "Через дюны.", noteEn: "Over the dunes.", x: 0.04, y: 0.80, target: "hollow" },
    ],
    people: [{ who: "crow", at: "fire-pit", x: 0.42, y: 0.66 }],
  },
  bells: {
    role: "sea cave", weather: "clear", timeOfDay: "day", crowded: false,
    summary: ["Утонувшие колокола: приливная пещера, лужа у входа, остов колокольной рамы с зелёным колоколом, мокрые камни, старый сундук на уступе, вырубленные ступени.",
      "The Drowned Bells: a tidal cave, a pool by the mouth, the frame of a bell with a green bell in it, wet rocks, an old chest on a ledge, steps cut in the rock."],
    light: ["свет от устья пещеры; внутри сумрак", "light from the cave mouth; dim within"],
    never: [["факелы на стенах", "torches on the walls"], ["сокровища грудой", "heaps of treasure"]],
    features: [
      { key: "sea-mouth", kind: "exit", ru: "Устье к морю", en: "Mouth to the sea", noteRu: "Вода приходит с приливом.", noteEn: "The tide comes in here.", x: 0.12, y: 0.30, shape: "arch", target: "hollow" },
      { key: "tide-pool", kind: "feature", ru: "Приливная лужа", en: "Tide pool", noteRu: "Холодная и глубокая.", noteEn: "Cold and deep.", x: 0.34, y: 0.70, shape: "pit" },
      { key: "bell-frame", kind: "feature", ru: "Колокольная рама", en: "Bell frame", noteRu: "Позеленевший колокол на брусе.", noteEn: "A green bell on a beam.", x: 0.58, y: 0.32, mustShow: true, shape: "tower" },
      { key: "wet-rocks", kind: "feature", ru: "Мокрые камни", en: "Wet rocks", noteRu: "Скользкие.", noteEn: "Slippery.", x: 0.76, y: 0.70, shape: "stone" },
      { key: "ledge-chest", kind: "object", ru: "Сундук на уступе", en: "Chest on the ledge", noteRu: "Заперт, обит медью.", noteEn: "Locked, copper-bound.", x: 0.86, y: 0.40, mustShow: true, state: "closed", shape: "crate" },
      { key: "rock-steps", kind: "feature", ru: "Вырубленные ступени", en: "Steps cut in the rock", noteRu: "Ведут на уступ.", noteEn: "Up to the ledge.", x: 0.94, y: 0.56, shape: "stairs" },
    ],
    people: [],
  },
};

const PEOPLE: Record<P["who"], { n: number; kind: Entity["kind"]; ru: string; en: string; role: string | null }> = {
  oake: { n: 11, kind: "npc", ru: "Начальник гавани Оук", en: "Harbourmaster Oake", role: null },
  wenna: { n: 12, kind: "npc", ru: "Венна-сетевязальщица", en: "Wenna the net-maker", role: null },
  crow: { n: 13, kind: "npc", ru: "Ворон", en: "Crow", role: "Rogue" },
  sela: { n: 14, kind: "companion", ru: "Села Марш", en: "Sela Marsh", role: "Cleric" },
};

export function coastSnapshot(language: L): CampaignSnapshot {
  const settings = createCampaignSettings(COAST_CAMPAIGN_ID);
  settings.language = language;
  const entity = (n: number, kind: Entity["kind"], label: string, role: string | null): Entity => ({
    ...row(n), kind, name: label, details: "", hp: null, max_hp: null, stats: {}, resources: {}, conditions: [], equipment_slots: [],
    character_sheet: role ? { schemaVersion: 2, mode: "structured_rpg", role } : null,
  });
  const entities = [entity(10, "player", t(language, "Тэмсин", "Tamsin"), "Ranger"), ...Object.values(PEOPLE).map((p) => entity(p.n, p.kind, t(language, p.ru, p.en), p.role))];
  const location = (key: keyof typeof NAMES, status: Location["status"], parentId?: string): Location =>
    ({ ...row(Number(I[key].slice(-3))), name: name(key, language), description: "", status, ...(parentId ? { detail: { parentId } } : {}) });
  const locations: Location[] = [
    location("world", "visited"), location("anchor", "visited", I.world),
    location("gullhaven", "visited", I.anchor), location("hollow", "visited", I.anchor), location("pinewood", "visited", I.anchor),
    location("watch", "known", I.anchor), location("camp", "known", I.anchor), location("bells", "rumored", I.anchor),
    location("quay", "visited", I.gullhaven), location("tavern", "visited", I.gullhaven), location("saltmarket", "visited", I.gullhaven),
    location("lantern", "known", I.gullhaven), location("harbourmaster", "known", I.gullhaven), location("seagate", "visited", I.gullhaven),
    location("netloft", "known", I.hollow), location("smokehouse", "visited", I.hollow), location("shrine", "known", I.hollow), location("slipway", "known", I.hollow),
  ];
  return structuredClone({
    timeline: { timelineId: id(900), epoch: 1 },
    campaign: { ...row(1), id: COAST_CAMPAIGN_ID, title: "The Saltreach", subtitle: t(language, "Синтетическая кампания · 2D", "Synthetic campaign · 2D"), language },
    settings: { campaign_id: COAST_CAMPAIGN_ID, revision: 1, updated_at: at(0), values: settings },
    settingsHistory: [], documents: [], entities, storages: [], items: [], sessions: [], scenes: [],
    publicState: { campaign_id: COAST_CAMPAIGN_ID, revision: 1, updated_at: at(0), summary: "", current_session_id: null, current_scene_id: null, current_location_id: I.gullhaven },
    quests: [], locations, assets: [], feedback: [], dmGuideDocumentId: id(120),
  }) as unknown as CampaignSnapshot;
}

/** The place's scene sheet, with its own weather and time of day. */
export function coastSheet(place: CoastPlace, language: L): SceneSheet {
  const p = COAST[place];
  const ru = language === "ru";
  return {
    summary: p.summary[ru ? 0 : 1], light: p.light[ru ? 0 : 1], timeOfDay: p.timeOfDay, weather: p.weather, crowded: p.crowded, never: p.never.map((n) => n[ru ? 0 : 1]), language,
    features: p.features.map((f) => ({ key: f.key, label: ru ? f.ru : f.en, kind: f.kind, description: ru ? f.noteRu : f.noteEn, mustShow: !!f.mustShow,
      targetLocationId: f.target ? I[f.target] : null, ...(f.state ? { state: f.state } : {}), ...(f.shape ? { shape: f.shape } : {}) })),
    people: p.people.map((who) => ({ name: t(language, PEOPLE[who.who].ru, PEOPLE[who.who].en), entityId: id(PEOPLE[who.who].n), at: who.at })),
  };
}

export function coastPois(place: CoastPlace, language: L): Poi[] {
  const p = COAST[place];
  const ru = language === "ru";
  const locationId = I[place];
  let n = 300 + COAST_PLACES.indexOf(place) * 20;
  const poi = (key: string, kind: PoiKind, label: string, note: string, x: number, y: number, extra: Partial<Poi> = {}): Poi => ({
    id: id(n++), locationId, key, kind, label, note, entityId: null, targetLocationId: null, x, y, confidence: 0.9, approximate: false, source: "owner", hidden: false,
    revision: 1, updatedAt: at(0), ...extra,
  });
  return [
    ...p.features.map((f) => poi(f.key, f.kind === "entrance" || f.kind === "exit" ? "exit" : f.kind, ru ? f.ru : f.en, ru ? f.noteRu : f.noteEn, f.x, f.y,
      f.target ? { targetLocationId: I[f.target] } : {})),
    ...p.people.map((who) => poi(`person-${who.who}`, "person", t(language, PEOPLE[who.who].ru, PEOPLE[who.who].en), "", who.x, who.y, { entityId: id(PEOPLE[who.who].n), source: "sheet" })),
  ];
}

/** The region prep: six places at region level, ten inside the two settlements, five routes. */
export function coastPrep(language: L): RegionPrep {
  const ru = language === "ru";
  const place = (key: keyof typeof I, role: string, x: number | null, y: number | null, whereRu: string, whereEn: string, look: string, within: string | null = null) =>
    ({ locationId: I[key], role, within, x, y, where: ru ? whereRu : whereEn, look });
  return {
    overview: ru ? "Солёный край: побережье с гаванью в устье реки, сосновый лес на холмах, дюны и бухта под утёсами." : "The Saltreach: a coast with a harbour town at a river mouth, pine forest on the hills, dunes and a cove under the cliffs.",
    landscape: "A coast: a river mouth in the north-west, pine forest on the hills inland, dunes and a cove in the south.",
    places: [
      place("gullhaven", "harbour town", 0.2, 0.36, "в устье реки, на берегу залива", "at the river mouth, on the shore of the bay", "a walled harbour town of slate roofs climbing from the quays"),
      place("pinewood", "forest road", 0.5, 0.3, "через сосновый лес на холмах", "through the pine forest on the hills", "a sandy track under tall pine trees"),
      place("hollow", "fishing village", 0.62, 0.72, "в бухте под утёсами", "in a cove under the cliffs", "tarred cottages and net racks on the shingle"),
      place("watch", "ruined watchtower", 0.1, 0.12, "на утёсе над заливом", "on the cliff above the bay", "a broken stone watchtower on the headland"),
      place("camp", "smugglers' camp", 0.86, 0.52, "в дюнах над маршем", "in the dunes above the marsh", "lean-tos and a fire pit hidden in the dunes"),
      place("bells", "sea cave", 0.4, 0.86, "у подножия мыса, в отлив", "at the foot of the headland, reached at low tide", "a tidal cave with a pool and an old bell frame"),
      place("quay", "fish quay", 0.2, 0.36, "у воды, под Морскими воротами", "by the water, below the Sea Gate", "a stone quay of fishing boats and drying nets", I.gullhaven),
      place("tavern", "harbour tavern", 0.2, 0.36, "у рыночной площади", "by the market square", "a crooked tavern with a gull on its sign", I.gullhaven),
      place("saltmarket", "fish market", 0.2, 0.36, "на рыночной площади", "on the market square", "a covered market of fish and salt", I.gullhaven),
      place("lantern", "lighthouse", 0.2, 0.36, "на конце мола", "at the end of the harbour mole", "a white lighthouse on the mole", I.gullhaven),
      place("harbourmaster", "harbourmaster's house", 0.2, 0.36, "над пристанью", "above the quay", "a tall narrow house with a weather vane", I.gullhaven),
      place("seagate", "sea gate", 0.2, 0.36, "в стене у пристани", "in the wall by the quay", "a stone gate with a portcullis", I.gullhaven),
      place("netloft", "net loft", 0.62, 0.72, "над лодками", "above the boats", "a long loft hung with nets", I.hollow),
      place("smokehouse", "smokehouse", 0.62, 0.72, "у ручья", "by the stream", "a squat smokehouse trailing smoke", I.hollow),
      place("shrine", "sea shrine", 0.62, 0.72, "на краю утёса", "on the edge of the cliff", "a little shrine of shells and driftwood", I.hollow),
      place("slipway", "boat slipway", 0.62, 0.72, "на берегу", "on the shingle", "a timber slipway into the cove", I.hollow),
    ],
    routes: [
      { from: I.gullhaven, to: I.pinewood, way: ru ? "прибрежная дорога через сосны" : "the coast road through the pines", days: 1 },
      { from: I.pinewood, to: I.hollow, way: ru ? "тропа вниз к бухте" : "the track down to the cove", days: 0.5 },
      { from: I.gullhaven, to: I.watch, way: ru ? "тропа по утёсу" : "the cliff path", days: 0.3 },
      { from: I.hollow, to: I.camp, way: ru ? "через дюны" : "across the dunes", days: 0.3 },
      { from: I.hollow, to: I.bells, way: ru ? "по берегу в отлив" : "along the shore at low tide", days: 0.2 },
    ],
    source: "records",
  };
}

export function coastRegionMap(language: L): RegionMap {
  return { anchorId: I.anchor, pictureId: null, signature: [I.gullhaven, I.hollow, I.pinewood, I.watch, I.camp, I.bells].sort().join(","), status: "ready", updatedAt: at(0), revision: 1,
    markers: [], check: null, sideList: [], prep: coastPrep(language), prepRevision: 1, prepDocumentId: null, picturePrepRevision: null };
}

/** The atlas's saved spots for the world, the region and its six places; the settlements' own places have none (the town
 * layout places them). */
export function coastPlacements(): MapPlacement[] {
  const spot = (key: keyof typeof I, level: MapPlacement["level"], parent: keyof typeof I | null, x: number, y: number): MapPlacement =>
    ({ campaign_id: COAST_CAMPAIGN_ID, location_id: I[key], level, parent_location_id: parent ? I[parent] : null, x, y, revision: 1, updated_at: at(0) });
  return [
    spot("world", "world", null, 0.5, 0.5), spot("anchor", "region", "world", 0.5, 0.5),
    spot("gullhaven", "local", "anchor", 0.2, 0.36), spot("pinewood", "local", "anchor", 0.5, 0.3), spot("hollow", "local", "anchor", 0.62, 0.72),
    spot("watch", "local", "anchor", 0.1, 0.12), spot("camp", "local", "anchor", 0.86, 0.52), spot("bells", "local", "anchor", 0.4, 0.86),
  ];
}
