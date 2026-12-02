"use client";

import { DEFAULT_BIG_REPLY_WORDS, DEFAULT_GRADE_STRENGTH, useWorldStylePrefs } from "@/lib/ui/world-style-prefs";
import { registry as r, Switch, useCopy } from "../registry/primitives";

// MERGE_PLAY_2 contract 4 (amendments 4.1, 5, 7): Settings → World style — how strongly the paintings are pulled to the
// campaign's look (the grade), whether every hotspot shows at rest, and how long a reply must be to open the page.
// Kept on this device for this campaign; nothing here is sent anywhere or changes the records.
export function WorldStyleControls({ campaignId }: { campaignId: string }) {
  const c = useCopy();
  const prefs = useWorldStylePrefs(campaignId);
  return (
    <div className={r.stack} style={{ gap: 10 }} data-testid="world-style-prefs">
      <label className={r.small} style={{ display: "grid", gap: 6 }}>
        <span>
          {c("Сила общего тона картин", "How strongly the paintings follow the world's look")}: <b>{Math.round(prefs.gradeStrength * 100)} %</b>
        </span>
        <input type="range" min={0} max={1} step={0.05} value={prefs.gradeStrength} data-testid="grade-strength"
          aria-valuetext={`${Math.round(prefs.gradeStrength * 100)} %`} onChange={(event) => prefs.setGradeStrength(Number(event.target.value))} />
        <span className={r.muted}>
          {c(`Каждая картина тянется к насыщенности и яркости образца стиля; 0 — как нарисовано. По умолчанию ${Math.round(DEFAULT_GRADE_STRENGTH * 100)} %.`,
            `Each painting is pulled towards the style reference's saturation and brightness; 0 leaves it as painted. Default ${Math.round(DEFAULT_GRADE_STRENGTH * 100)}%.`)}
        </span>
      </label>
      <Switch checked={prefs.showAllHotspots} onChange={prefs.setShowAllHotspots}
        title={c("Показывать все точки на сцене", "Show all hotspots")}
        hint={c("Иначе в покое видна только маленькая тёплая точка; кольцо и имя — при наведении или касании.", "Otherwise only a small warm dot at rest; the ring and the name on hover or touch.")} />
      <label className={r.small} style={{ display: "grid", gap: 6 }}>
        <span>{c("Длинный ответ открывает страницу, если в нём больше слов, чем", "A long reply opens the page when it has more words than")}</span>
        <input type="number" min={0} max={2000} step={10} value={prefs.bigReplyWords} data-testid="big-reply-words" style={{ maxWidth: 120 }}
          onChange={(event) => prefs.setBigReplyWords(Number(event.target.value) || 0)} />
        <span className={r.muted}>
          {c(`Смена сцены и начало боя тоже открывают страницу; картина уходит в угол до следующего хода. 0 — никогда. По умолчанию ${DEFAULT_BIG_REPLY_WORDS}.`,
            `A scene change and a fight's start open it too; the picture waits in a corner until the next turn. 0 — never. Default ${DEFAULT_BIG_REPLY_WORDS}.`)}
        </span>
      </label>
    </div>
  );
}
