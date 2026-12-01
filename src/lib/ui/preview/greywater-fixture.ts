// ENGINE_2D_1: the Greywater polygon as synthetic records — written by the
// session from the five place *kinds* the owner named (a mine mouth, a mining
// village, a moor road, a river-quay inn, a baron's hall), with Vell's Reach as
// the river town the inn and the hall lie in. No campaign dialogue, no owner
// material. Each place has a scene sheet (features with their states, people),
// hotspots placed on its stand-in painting (the LIVE2D_1 probe pictures, which are
// synthetic too: no new picture is drawn here, no paid call), and the region prep
// (roles, where/look words, two routes). Built per language; read at runtime only.
// ENGINE_2D_2: each feature carries its `shape` word (a headframe is a tower, the ford a ford); the crier's platform and
// the ways out on the moor have none (the renderer's generic platform and cairns).
import { createCampaignSettings } from "../../campaign-settings.ts";
import type { CampaignSnapshot, Entity, Location } from "../../persistence/contracts.ts";
import type { MapPlacement } from "../../map/placement-contracts.ts";
import type { FeatureShape, FeatureState, Poi, PoiKind, RegionMap, RegionPrep, SceneSheet, SceneWeather, SheetFeatureKind } from "../../live2d/contracts.ts";

export const GREYWATER_CAMPAIGN_ID = "6e6e6e6e-0000-4000-8000-000000000001";
const id = (n: number) => `6e6e6e6e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 9, minute)).toISOString();
const row = (n: number) => ({ id: id(n), campaign_id: GREYWATER_CAMPAIGN_ID, revision: 1, updated_at: at(0) });

export type GreywaterPlace = "mine" | "village" | "road" | "inn" | "hall";
export const GREYWATER_PLACES: GreywaterPlace[] = ["mine", "village", "road", "inn", "hall"];
export const GREYWATER_IDS = {
  hero: id(10), corwin: id(11), hesk: id(12), marra: id(13), ilsa: id(14), doyle: id(15),
  reach: id(50), village: id(51), mine: id(52), road: id(53), inn: id(54), hall: id(55), anchor: id(56),
  counting: id(57), temple: id(58), bridge: id(59), office: id(60), chapel: id(61), world: id(62),
};
const I = GREYWATER_IDS;
type L = "ru" | "en";
const t = (language: L, ru: string, en: string) => (language === "ru" ? ru : en);

/** Place names, as each language writes them (the Russian ones transliterate the owner's names). */
const NAMES: Record<"reach" | GreywaterPlace | "anchor" | "counting" | "temple" | "bridge" | "office" | "chapel" | "world", [string, string]> = {
  world: ["Северные марки", "the North Marches"],
  reach: ["Веллс-Рич", "Vell's Reach"], village: ["Грейуотер", "Greywater"], mine: ["Грейуотерская шахта", "Greywater Mine"],
  road: ["Вересковая дорога", "the Moor Road"], inn: ["Утопленный фонарь", "The Drowned Lantern"], hall: ["Зал Веллов", "Vell Hall"], anchor: ["Пустошь Велла", "Vell's Moor"],
  // Amendment 1: the two settlements' own places, at town scale.
  counting: ["Счётный дом", "the Counting House"], temple: ["Храм Прилива", "the Tide Temple"], bridge: ["Старый мост", "the Old Bridge"],
  office: ["Шахтная контора", "the Mine Office"], chapel: ["Часовня", "the Chapel"],
};
const name = (key: keyof typeof NAMES, language: L) => NAMES[key][language === "ru" ? 0 : 1];

/** One feature of a place: its sheet entry and its hotspot on the stand-in painting (x, y from the top-left). */
type F = { key: string; kind: SheetFeatureKind; ru: string; en: string; noteRu: string; noteEn: string; x: number; y: number; mustShow?: boolean; state?: FeatureState; shape?: FeatureShape; target?: keyof typeof I };
type P = { who: "hesk" | "marra" | "ilsa" | "doyle" | "corwin"; at: string; x: number; y: number };
type PlaceFixture = { role: string; picture: string; light: [string, string]; summary: [string, string]; crowded: boolean; never: [string, string][]; features: F[]; people: P[] };

export const GREYWATER: Record<GreywaterPlace, PlaceFixture> = {
  mine: {
    role: "mine mouth", picture: "/preview/live2d/greywater/mine.jpg", crowded: false,
    summary: ["Устье шахты на голом склоне: деревянный копёр с колесом над заколоченным входом, отвал пустой породы, тележка у тропы, покосившаяся ламповая.",
      "A mine mouth on a bare hillside: a timber headframe with its wheel over a boarded entrance, a spoil heap, a cart by the track, a sagging lamp shed."],
    light: ["свет только небесный; в ламповой давно не жгут ламп", "sky light only; no lamp has burned in the lamp shed for a long time"],
    never: [["рельсы", "rails"], ["кузня", "a forge"]],
    features: [
      { key: "mine-mouth", kind: "entrance", ru: "Устье шахты", en: "Mine mouth", noteRu: "Вход заколочен крест-накрест.", noteEn: "The entrance is boarded crosswise.", x: 0.34, y: 0.37, mustShow: true, state: "closed", shape: "arch" },
      { key: "headframe", kind: "feature", ru: "Копёр", en: "Headframe", noteRu: "Деревянный копёр с ржавым колесом.", noteEn: "A timber headframe with a rusted wheel.", x: 0.31, y: 0.12, mustShow: true, shape: "tower" },
      { key: "spoil-heap", kind: "feature", ru: "Отвал", en: "Spoil heap", noteRu: "Гора серой пустой породы.", noteEn: "A heap of grey waste rock.", x: 0.68, y: 0.26, shape: "stone" },
      { key: "lamp-shed", kind: "object", ru: "Ламповая", en: "Lamp shed", noteRu: "Крыша провалилась.", noteEn: "Its roof has fallen in.", x: 0.88, y: 0.47, state: "broken", shape: "wall" },
      { key: "ore-cart", kind: "object", ru: "Рудная тележка", en: "Ore cart", noteRu: "Пустая тележка без одного борта.", noteEn: "An empty cart missing one side.", x: 0.73, y: 0.58, mustShow: true, shape: "cart" },
      { key: "old-fence", kind: "feature", ru: "Старая изгородь", en: "Old fence", noteRu: "Жерди повалены.", noteEn: "Its rails are down.", x: 0.30, y: 0.74, shape: "wall" },
      { key: "track-down", kind: "exit", ru: "Тропа в Грейуотер", en: "Track to Greywater", noteRu: "Тележный путь вниз по ручью.", noteEn: "The cart track down the beck.", x: 0.60, y: 0.70, target: "village" },
    ],
    people: [{ who: "hesk", at: "mine-mouth", x: 0.40, y: 0.47 }],
  },
  village: {
    role: "mining village", picture: "/preview/live2d/greywater/village.jpg", crowded: true,
    summary: ["Площадь шахтёрской деревни: колодец под навесом, дом старосты, лавки под полосатыми тентами, помост глашатая, арка на северную тропу.",
      "The square of a mining village: a roofed well, the reeve's house, stalls under striped awnings, a crier's platform, an arch to the north track."],
    light: ["фонарь у лавки ламповщика", "a lantern by the lamp-oil stall"],
    never: [["фонтан", "a fountain"], ["стража на стенах", "guards on the walls"]],
    features: [
      { key: "well", kind: "feature", ru: "Колодец", en: "Well", noteRu: "Колодец под тесовой крышей.", noteEn: "A well under a shingle roof.", x: 0.40, y: 0.46, mustShow: true, shape: "well" },
      { key: "reeve-house", kind: "entrance", ru: "Дом старосты", en: "Reeve's house", noteRu: "Дверь открыта.", noteEn: "The door stands open.", x: 0.46, y: 0.25, mustShow: true, state: "open", shape: "door" },
      { key: "red-stall", kind: "object", ru: "Прилавок с зеленью", en: "Greens stall", noteRu: "Капуста, лук, репа.", noteEn: "Cabbage, onions, turnips.", x: 0.13, y: 0.66, shape: "counter" },
      { key: "oil-stall", kind: "object", ru: "Лавка ламповщика", en: "Lamp-oil stall", noteRu: "Горшки с маслом для ламп.", noteEn: "Pots of lamp oil.", x: 0.86, y: 0.76, mustShow: true, shape: "counter" },
      { key: "lantern", kind: "object", ru: "Фонарь у лавки", en: "Stall lantern", noteRu: "Масляный фонарь на крюке.", noteEn: "An oil lantern on a hook.", x: 0.71, y: 0.28, state: "lit", shape: "post" },
      { key: "crier-stage", kind: "feature", ru: "Помост глашатая", en: "Crier's platform", noteRu: "Дощатый помост с перилами.", noteEn: "A plank platform with a rail.", x: 0.83, y: 0.44 },
      { key: "north-arch", kind: "exit", ru: "Северная арка", en: "North arch", noteRu: "Тропа к шахте.", noteEn: "The track to the mine.", x: 0.93, y: 0.26, target: "mine", shape: "arch" },
    ],
    people: [{ who: "marra", at: "crier-stage", x: 0.82, y: 0.33 }],
  },
  road: {
    role: "moor road", picture: "/preview/live2d/greywater/road.jpg", crowded: false,
    summary: ["Вересковая дорога у брода: указатель на берегу, вешки через перекат, обгорелые сваи старого моста, валуны у колеи.",
      "The moor road at a ford: a signpost on the bank, marker stakes across the riffle, the burnt piles of an old bridge, boulders by the ruts."],
    light: ["только небо", "the sky only"],
    never: [["мост", "a bridge"], ["лодка", "a boat"]],
    features: [
      { key: "signpost", kind: "object", ru: "Указатель", en: "Signpost", noteRu: "Стрелка без надписи.", noteEn: "An arm with no words left.", x: 0.09, y: 0.42, mustShow: true, shape: "post" },
      { key: "ford", kind: "feature", ru: "Брод", en: "Ford", noteRu: "Вода по колено, камни скользкие.", noteEn: "Knee-deep, the stones slick.", x: 0.42, y: 0.40, mustShow: true, shape: "ford" },
      { key: "stakes", kind: "feature", ru: "Вешки", en: "Marker stakes", noteRu: "Отмечают мелкое место.", noteEn: "They mark the shallows.", x: 0.60, y: 0.44, shape: "post" },
      { key: "old-piles", kind: "object", ru: "Старые сваи", en: "Old piles", noteRu: "Обгорелые сваи моста.", noteEn: "The burnt piles of a bridge.", x: 0.83, y: 0.24, state: "broken", shape: "bridge" },
      { key: "boulders", kind: "object", ru: "Валуны", en: "Boulders", noteRu: "За ними можно укрыться.", noteEn: "Cover, if it comes to it.", x: 0.74, y: 0.74, shape: "stone" },
      { key: "road-west", kind: "exit", ru: "Дорога на Веллс-Рич", en: "Road to Vell's Reach", noteRu: "Колея уходит на юго-запад.", noteEn: "The ruts run south-west.", x: 0.12, y: 0.88, target: "reach" },
      { key: "road-east", kind: "exit", ru: "Дорога на Грейуотер", en: "Road to Greywater", noteRu: "За бродом дорога поднимается к холмам.", noteEn: "Past the ford the road climbs to the hills.", x: 0.66, y: 0.21, target: "village" },
    ],
    people: [],
  },
  inn: {
    role: "river-quay inn", picture: "/preview/live2d/greywater/inn.jpg", crowded: false,
    summary: ["Общий зал трактира на пристани: дубовая дверь на причал, длинная стойка, бочки, каменный очаг, люстра-колесо со свечами, лестница наверх.",
      "The common room of a quay inn: an oak door to the wharf, a long counter, barrels, a stone hearth, a wheel chandelier with candles, stairs up."],
    light: ["очаг, свечи люстры, свеча на столе", "the hearth, the chandelier's candles, a candle on a table"],
    never: [["окна на реку", "windows on the river"], ["музыканты", "musicians"]],
    features: [
      { key: "quay-door", kind: "entrance", ru: "Дверь на причал", en: "Quay door", noteRu: "Тяжёлая дверь, закрыта на засов.", noteEn: "A heavy door, barred.", x: 0.06, y: 0.42, mustShow: true, state: "closed", target: "reach", shape: "door" },
      { key: "counter", kind: "feature", ru: "Стойка", en: "Counter", noteRu: "За ней — хозяйка.", noteEn: "The landlady keeps behind it.", x: 0.38, y: 0.47, mustShow: true, shape: "counter" },
      { key: "barrels", kind: "object", ru: "Бочки", en: "Barrels", noteRu: "Эль с верховьев.", noteEn: "Ale from upriver.", x: 0.22, y: 0.65, shape: "barrel" },
      { key: "hearth", kind: "feature", ru: "Очаг", en: "Hearth", noteRu: "Огонь разведён.", noteEn: "A fire is laid and lit.", x: 0.70, y: 0.38, mustShow: true, state: "lit", shape: "hearth" },
      { key: "chandelier", kind: "object", ru: "Люстра-колесо", en: "Wheel chandelier", noteRu: "Свечи горят.", noteEn: "Its candles burn.", x: 0.43, y: 0.15, state: "lit", shape: "wheel" },
      { key: "candle-table", kind: "object", ru: "Стол со свечой", en: "Candle table", noteRu: "Кружка и свеча.", noteEn: "A mug and a candle.", x: 0.88, y: 0.69, state: "lit", shape: "table" },
      { key: "stairs", kind: "feature", ru: "Лестница", en: "Stairs", noteRu: "Наверх, к комнатам.", noteEn: "Up to the rooms.", x: 0.93, y: 0.32, shape: "stairs" },
    ],
    people: [{ who: "ilsa", at: "counter", x: 0.31, y: 0.40 }, { who: "corwin", at: "candle-table", x: 0.80, y: 0.80 }],
  },
  hall: {
    role: "baron's hall", picture: "/preview/live2d/greywater/hall.jpg", crowded: false,
    summary: ["Двор у ворот баронского зала: поднятая решётка, жаровня, стойка с копьями, окошко стражи, лестница на стену, окованный сундук.",
      "The yard inside the gate of the baron's hall: a raised portcullis, a brazier, a spear rack, a guard hatch, a stair to the wall, an iron-bound chest."],
    light: ["жаровня у стены; факел на стене не зажжён", "a brazier by the wall; the wall torch is not lit"],
    never: [["конные", "riders"], ["трон", "a throne"]],
    features: [
      { key: "portcullis", kind: "entrance", ru: "Решётка ворот", en: "Portcullis", noteRu: "Поднята.", noteEn: "Raised.", x: 0.25, y: 0.33, mustShow: true, state: "open", target: "reach", shape: "gate" },
      { key: "brazier", kind: "object", ru: "Жаровня", en: "Brazier", noteRu: "Угли рдеют.", noteEn: "The coals glow.", x: 0.50, y: 0.66, mustShow: true, state: "lit", shape: "fire" },
      { key: "wall-torch", kind: "object", ru: "Факел на стене", en: "Wall torch", noteRu: "Не зажжён.", noteEn: "Not lit.", x: 0.465, y: 0.43, state: "unlit", shape: "post" },
      { key: "spear-rack", kind: "object", ru: "Стойка с копьями", en: "Spear rack", noteRu: "Шесть копий.", noteEn: "Six spears.", x: 0.74, y: 0.58, shape: "rack" },
      { key: "guard-hatch", kind: "object", ru: "Окошко стражи", en: "Guard hatch", noteRu: "Ставень закрыт.", noteEn: "The shutter is closed.", x: 0.635, y: 0.53, state: "closed", shape: "door" },
      { key: "wall-stair", kind: "feature", ru: "Лестница на стену", en: "Wall stair", noteRu: "Деревянная, крутая.", noteEn: "Wooden and steep.", x: 0.86, y: 0.45, mustShow: true, shape: "stairs" },
      { key: "chest", kind: "object", ru: "Окованный сундук", en: "Iron-bound chest", noteRu: "Заперт.", noteEn: "Locked.", x: 0.96, y: 0.80, shape: "crate" },
    ],
    people: [{ who: "doyle", at: "brazier", x: 0.56, y: 0.72 }],
  },
};

const PEOPLE: Record<P["who"], { n: number; kind: Entity["kind"]; ru: string; en: string; role: string | null }> = {
  hesk: { n: 12, kind: "npc", ru: "Старый Геск", en: "Old Hesk", role: null },
  marra: { n: 13, kind: "npc", ru: "Староста Марра", en: "Reeve Marra", role: null },
  ilsa: { n: 14, kind: "npc", ru: "Хозяйка Ильза", en: "Landlady Ilsa", role: null },
  doyle: { n: 15, kind: "npc", ru: "Сержант Дойл", en: "Sergeant Doyle", role: "Fighter" },
  corwin: { n: 11, kind: "companion", ru: "Корвин Хейл", en: "Corwin Hale", role: "Ranger" },
};

export function greywaterSnapshot(language: L): CampaignSnapshot {
  const settings = createCampaignSettings(GREYWATER_CAMPAIGN_ID);
  settings.language = language;
  const entity = (n: number, kind: Entity["kind"], name: string, role: string | null): Entity => ({
    ...row(n), kind, name, details: "", hp: null, max_hp: null, stats: {}, resources: {}, conditions: [], equipment_slots: [],
    character_sheet: role ? { schemaVersion: 2, mode: "structured_rpg", role } : null,
  });
  const entities = [entity(10, "player", t(language, "Ардал", "Ardal"), "Fighter"), ...Object.values(PEOPLE).map((row) => entity(row.n, row.kind, t(language, row.ru, row.en), row.role))];
  const location = (key: keyof typeof I & keyof typeof NAMES, status: Location["status"], parentId?: string): Location =>
    ({ ...row(Number(I[key].slice(-3))), name: name(key, language), description: "", status, ...(parentId ? { detail: { parentId } } : {}) });
  const locations: Location[] = [
    location("world", "visited"), location("anchor", "visited", I.world),
    location("reach", "visited", I.anchor), location("village", "visited", I.anchor), location("mine", "known", I.anchor), location("road", "visited", I.anchor),
    location("inn", "visited", I.reach), location("hall", "known", I.reach),
    location("counting", "known", I.reach), location("temple", "visited", I.reach), location("bridge", "visited", I.reach),
    location("office", "known", I.village), location("chapel", "rumored", I.village),
  ];
  return structuredClone({
    timeline: { timelineId: id(900), epoch: 1 },
    campaign: { ...row(1), id: GREYWATER_CAMPAIGN_ID, title: "Greywater", subtitle: t(language, "Синтетический полигон · 2D", "Synthetic polygon · 2D"), language },
    settings: { campaign_id: GREYWATER_CAMPAIGN_ID, revision: 1, updated_at: at(0), values: settings },
    settingsHistory: [], documents: [], entities, storages: [], items: [], sessions: [], scenes: [],
    publicState: { campaign_id: GREYWATER_CAMPAIGN_ID, revision: 1, updated_at: at(0), summary: "", current_session_id: null, current_scene_id: null, current_location_id: I.village },
    quests: [], locations, assets: [], feedback: [], dmGuideDocumentId: id(120),
  }) as unknown as CampaignSnapshot;
}

/** The place's scene sheet, for one time of day and one weather (the two fields the previews vary). */
export function greywaterSheet(place: GreywaterPlace, language: L, timeOfDay: string | null, weather: SceneWeather | null): SceneSheet {
  const p = GREYWATER[place];
  const ru = language === "ru";
  return {
    summary: p.summary[ru ? 0 : 1], light: p.light[ru ? 0 : 1], timeOfDay, crowded: p.crowded, never: p.never.map((row) => row[ru ? 0 : 1]), language,
    ...(weather ? { weather } : {}),
    features: p.features.map((row) => ({ key: row.key, label: ru ? row.ru : row.en, kind: row.kind, description: ru ? row.noteRu : row.noteEn, mustShow: !!row.mustShow,
      targetLocationId: row.target ? I[row.target] : null, ...(row.state ? { state: row.state } : {}), ...(row.shape ? { shape: row.shape } : {}) })),
    people: p.people.map((row) => ({ name: t(language, PEOPLE[row.who].ru, PEOPLE[row.who].en), entityId: id(PEOPLE[row.who].n), at: row.at })),
  };
}

/** The place's hotspots: one per feature (an entrance or exit is an exit hotspot), one per person present. */
export function greywaterPois(place: GreywaterPlace, language: L): Poi[] {
  const p = GREYWATER[place];
  const ru = language === "ru";
  const locationId = I[place];
  let n = 300 + GREYWATER_PLACES.indexOf(place) * 20;
  const poi = (key: string, kind: PoiKind, label: string, note: string, x: number, y: number, extra: Partial<Poi> = {}): Poi => ({
    id: id(n++), locationId, key, kind, label, note, entityId: null, targetLocationId: null, x, y, confidence: 0.9, approximate: false, source: "owner", hidden: false,
    revision: 1, updatedAt: at(0), ...extra,
  });
  return [
    ...p.features.map((row) => poi(row.key, row.kind === "entrance" || row.kind === "exit" ? "exit" : row.kind, ru ? row.ru : row.en, ru ? row.noteRu : row.noteEn, row.x, row.y,
      row.target ? { targetLocationId: I[row.target] } : {})),
    ...p.people.map((row) => poi(`person-${row.who}`, "person", t(language, PEOPLE[row.who].ru, PEOPLE[row.who].en), "", row.x, row.y, { entityId: id(PEOPLE[row.who].n), source: "sheet" })),
  ];
}

/** The region's prep (the DM's design, public part): four places at region level, the inn and the hall inside Vell's
 * Reach, two routes. `role` is the record of what each place is; `where` and `look` carry the terrain words. */
export function greywaterPrep(language: L): RegionPrep {
  const ru = language === "ru";
  const place = (key: keyof typeof I, role: string, x: number | null, y: number | null, whereRu: string, whereEn: string, look: string, within: string | null = null) =>
    ({ locationId: I[key], role, within, x, y, where: ru ? whereRu : whereEn, look });
  return {
    overview: ru ? "Пустошь Велла: вересковая пустошь между рекой на юге и холмами на северо-востоке." : "Vell's Moor: heather moor between the river in the south and the hills in the north-east.",
    landscape: "A heather moor; a river along the south-west; bare hills in the north-east.",
    places: [
      place("reach", "river town", 0.2, 0.72, "на северном берегу реки, где начинается дорога через пустошь", "on the river's north bank where the moor road begins", "a walled river town with a quay"),
      place("road", "moor road", 0.45, 0.52, "через открытую вересковую пустошь, у брода", "across the open heather moor, at a ford", "a rutted track over the moor with a ford"),
      place("village", "mining village", 0.68, 0.33, "в складке холмов под шахтой, у ручья", "in a fold of the hills under the mine, by a beck", "a huddle of slate-roofed cottages by a beck"),
      place("mine", "mine mouth", 0.83, 0.16, "высоко на голом склоне над Грейуотером", "high on the bare hillside above Greywater", "a timber headframe over a mine mouth on a hillside"),
      place("inn", "river-quay inn", 0.2, 0.72, "на пристани Веллс-Рича", "on the quay of Vell's Reach", "a tall inn on the quay", I.reach),
      place("hall", "baron's hall", 0.2, 0.72, "над городом, за стеной", "above the town, behind a wall", "a stone hall with a gatehouse", I.reach),
      place("counting", "counting house", 0.2, 0.72, "у рыночной площади", "by the market square", "a narrow stone counting house", I.reach),
      place("temple", "temple", 0.2, 0.72, "у реки", "by the river", "a temple with a green copper roof", I.reach),
      place("bridge", "stone bridge", 0.2, 0.72, "через реку на юге города", "across the river south of the town", "an old stone bridge of three arches", I.reach),
      place("office", "mine office", 0.68, 0.33, "у тропы к шахте", "by the track to the mine", "a timber office with a weighbridge", I.village),
      place("chapel", "chapel", 0.68, 0.33, "говорят, на краю деревни", "on the edge of the village, they say", "a small slate chapel", I.village),
    ],
    routes: [
      { from: I.reach, to: I.village, way: ru ? "Вересковая дорога через пустошь и брод" : "the moor road across the heath and the ford", days: 2 },
      { from: I.village, to: I.mine, way: ru ? "тележный путь вверх по ручью" : "the cart track up the beck", days: 0.2 },
    ],
    source: "records",
  };
}

export function greywaterRegionMap(language: L): RegionMap {
  return { anchorId: I.anchor, pictureId: null, signature: [I.reach, I.village, I.mine, I.road].sort().join(","), status: "ready", updatedAt: at(0), revision: 1, markers: [],
    check: null, sideList: [], prep: greywaterPrep(language), prepRevision: 1, prepDocumentId: null, picturePrepRevision: null };
}

/** The atlas's saved spots (records: where the owner or the DM put each place on the map): the world, the region, its four
 * places. The settlements' own places have no saved spot: the placement code derives one round their settlement, and
 * the town scale is laid out from those (LIVE2D_1's hierarchy). */
export function greywaterPlacements(): MapPlacement[] {
  const spot = (key: keyof typeof I, level: MapPlacement["level"], parent: keyof typeof I | null, x: number, y: number): MapPlacement =>
    ({ campaign_id: GREYWATER_CAMPAIGN_ID, location_id: I[key], level, parent_location_id: parent ? I[parent] : null, x, y, revision: 1, updated_at: at(0) });
  return [
    spot("world", "world", null, 0.5, 0.5), spot("anchor", "region", "world", 0.5, 0.5),
    spot("reach", "local", "anchor", 0.2, 0.72), spot("road", "local", "anchor", 0.45, 0.52), spot("village", "local", "anchor", 0.68, 0.33), spot("mine", "local", "anchor", 0.83, 0.16),
  ];
}
