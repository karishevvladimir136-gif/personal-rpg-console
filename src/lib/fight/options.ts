// FIGHT_FEEL_1 Part 3 items 14–15: the campaign's fight switches, kept in the DM options object (migration 73's
// bounded object takes a string or a boolean under any short key, so no migration): `fightMode` — «saves» (the
// default: after a party wipe the DM offers a rollback through the saves) or «heroic» (dead is dead); `killingBlow` —
// the «How do you want to do this?» ask on a significant foe's death by the hero's hand (on by default; false turns it
// off). Pure, client-safe.
export const FIGHT_OPTION_VALUES = { fightMode: ["saves", "heroic"] as const, killingBlow: [true, false] as const, partyInstantDeath: [true, false] as const };
export type FightMode = (typeof FIGHT_OPTION_VALUES.fightMode)[number];

export function fightOptions(dmOptions: unknown): { mode: FightMode; killingBlow: boolean; partyInstantDeath: boolean } {
  const v = dmOptions && typeof dmOptions === "object" && !Array.isArray(dmOptions) ? dmOptions as Record<string, unknown> : {};
  return { mode: v.fightMode === "heroic" ? "heroic" : "saves", killingBlow: v.killingBlow !== false, partyInstantDeath: v.partyInstantDeath === true };
}

/** The settings screen's words for the switches ([Russian, English]); the screen renders them beside the DM's other
 * options (settings-screen.tsx, the FIGHT_FEEL_1 hook). */
export const FIGHT_SETTING_WORDS = {
  modeTitle: ["Бой: если партия пала", "Fights: when the party falls"],
  saves: ["сохранения", "saves"],
  heroic: ["героически", "heroic"],
  modeHint: ["«Сохранения» (по умолчанию): если партия пала, ведущий сначала рассказывает сцену — решают обстоятельства, — а потом, вне истории, предлагает загрузить сохранение перед боем или на несколько ходов раньше. «Героически»: мёртвый — мёртв, отката не предлагают.",
    "«Saves» (the default): when the party falls, the DM first tells the scene — the circumstances decide — and then, outside the story, offers to load the save from before the fight or a few turns back. «Heroic»: dead is dead; no rollback is offered."],
  partyInstantDeathTitle: ["Мгновенная смерть от огромного урона", "Instant death from massive damage"],
  partyInstantDeathHint: ["По умолчанию герой и спутники получают спасброски от смерти. Если включить, один удар убьёт персонажа сразу, когда после потери всех хитов остаток урона не меньше его максимума хитов. Правила отката и гибели врагов не меняются.",
    "By default the party gets death saves. When enabled, a single hit kills a party member outright if damage left after reaching zero HP equals or exceeds their HP maximum. Rollback and enemy rules stay the same."],
  killingBlowTitle: ["Добивающий удар — мой", "The killing blow is mine"],
  killingBlowHint: ["Включено (по умолчанию): когда герой сражает значимого врага — босса, врага с моделью характера или последнего на поле, — ведущий спрашивает «Как ты хочешь это сделать?» и ждёт твоих слов. Выключено: удар рассказывает ведущий.",
    "On (the default): when the hero brings down a significant foe — a boss, a foe with a Character Model, or the last one standing — the DM asks «How do you want to do this?» and waits for your words. Off: the DM tells the blow."],
} as const;
