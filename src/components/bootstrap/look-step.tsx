"use client";
// ENGINE_2D_3A Part 3 item 8: «The look of this world» — the owner writes how the world looks, three pictures are drawn
// from the words (FLUX.2 [pro] on the server, about $0.09 in all), the owner picks one, and it becomes the campaign's
// style reference: every picture of the campaign follows it. In the wizard's DM step and in Settings → World style.
// A synthetic preview (or a test) draws nothing: it shows the fixture's three pictures.
// MERGE_PLAY_2 a4.2 / a4.3: on «Use this look» the browser reads the picked picture's palette (eight swatches) and its mean
// saturation and value on a canvas and sends them with the pick; the server keeps them beside the style picture and makes
// the map twin (the same world from above, about $0.15, once). The swatches are shown under the saved line.
import { useEffect, useState } from "react";
import { defaultPicturesTransport, lookFromImage, type PicturesTransport } from "../../lib/ui/pictures-client";
import { LOOK_FIXTURE_WORDS, LOOK_MAX_CHARS, LOOK_PRICE_USD_MICROS, LOOK_SEEDS, MAP_TWIN_PRICE_USD_MICROS, lookWords, type LookCandidates } from "../../lib/visual-frame/look";
import { colourName, type Swatch } from "../../lib/visual-frame/palette";
import { registry as reg } from "../registry/primitives";
import w from "./wizard.module.css";

export type LookTransport = Pick<PicturesTransport, "send">;
/** The preview's fixture: three ready pictures (the fresh coast campaign's look candidates), no request. */
export const PREVIEW_LOOK: LookCandidates = {
  words: LOOK_FIXTURE_WORDS,
  candidates: ["a", "b", "c"].map((key) => ({ id: `preview-${key}`, dataUrl: `/preview/live2d/coast/look-${key}.jpg`, width: 1024, height: 576 })),
  costUsdMicros: 0,
};

/** WIZARD_POLISH_1 item 4: the look step's state, kept by the wizard in its draft — the three pictures drawn, the pick, the
 * saved line — so going back and forward shows them again with no redraw and no charge. */
export type LookDraft = { words: string; made: LookCandidates | null; picked: string | null; saved: boolean; palette: Swatch[] | null };
const lookKey = (campaignId: string) => `rpg:wizard:look:${campaignId}`;
/** The draft as this tab kept it (a reload of the DM step); null when there is none or it does not read. */
export function readLookDraft(campaignId: string): LookDraft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(lookKey(campaignId)) ?? "null") as LookDraft | null;
    return value && typeof value.words === "string" && (value.made === null || Array.isArray(value.made?.candidates)) ? value : null;
  } catch { return null; }
}
export function writeLookDraft(campaignId: string, value: LookDraft) {
  // Three pictures as data URLs fit the tab's storage; when they do not, the draft is still kept in memory.
  try { sessionStorage.setItem(lookKey(campaignId), JSON.stringify(value)); } catch { /* kept in memory */ }
}

export function LookOfWorld({ language, campaignId, preview, transport, initialWords = "", onSaved, draft, onDraft }: {
  language: "en" | "ru"; campaignId: string | null; preview?: boolean; transport?: LookTransport; initialWords?: string; onSaved?: () => void;
  /** The wizard's kept draft and where each change goes (item 4). */
  draft?: LookDraft | null; onDraft?: (draft: LookDraft) => void;
}) {
  const ru = language === "ru";
  const send = (transport ?? defaultPicturesTransport).send;
  const [words, setWords] = useState(draft?.words ?? initialWords);
  const [made, setMade] = useState<LookCandidates | null>(draft?.made ?? null);
  const [picked, setPicked] = useState<string | null>(draft?.picked ?? null);
  const [saved, setSaved] = useState(draft?.saved ?? false);
  const [busy, setBusy] = useState<"draw" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [palette, setPalette] = useState<Swatch[] | null>(draft?.palette ?? null);
  useEffect(() => { onDraft?.({ words, made, picked, saved, palette }); }, [words, made, picked, saved, palette, onDraft]);
  const valid = lookWords(words) !== null;
  const price = `$${((LOOK_PRICE_USD_MICROS * LOOK_SEEDS.length) / 1e6).toFixed(2)}`;
  const twinPrice = `$${(MAP_TWIN_PRICE_USD_MICROS / 1e6).toFixed(2)}`;
  const failed = (cause: unknown) => {
    const code = String((cause as { code?: unknown } | null)?.code ?? "");
    setError(code === "not_configured"
      ? (ru ? "Для картинок нужен ключ fal в .env.local (docs/SANDBOX.md). Игра идёт и без них." : "Pictures need the fal key in .env.local (docs/SANDBOX.md). The game plays on without them.")
      : (ru ? "Не получилось. Проверь соединение и попробуй ещё раз." : "That did not work. Check the connection and try again."));
  };
  const draw = async () => {
    if (!valid || busy) return;
    setError(null); setPicked(null); setSaved(false);
    if (preview || !campaignId) { setMade({ ...PREVIEW_LOOK, words: lookWords(words)! }); return; }
    setBusy("draw");
    try { setMade(await send("pictures.look.candidates", campaignId, { words }) as LookCandidates); } catch (cause) { failed(cause); } finally { setBusy(null); }
  };
  const save = async () => {
    if (!made || !picked || busy) return;
    setError(null);
    const source = made.candidates.find((row) => row.id === picked)?.dataUrl ?? null;
    if (preview || !campaignId) {
      // the preview reads its fixture picture's palette too (same origin), and posts nothing
      setSaved(true); onSaved?.();
      if (source) void lookFromImage(source).then((look) => setPalette(look?.palette ?? null));
      return;
    }
    setBusy("save");
    try {
      // a4.3: the palette and the stats from the picked picture (a data URL: the canvas stays clean); none — the pick alone
      const look = source ? await lookFromImage(source) : null;
      await send("pictures.look.save", campaignId, { candidateId: picked, words: made.words, language, ...(look ? { look } : {}) });
      setPalette(look?.palette ?? null); setSaved(true); onSaved?.();
    }
    catch (cause) { failed(cause); } finally { setBusy(null); }
  };
  return (
    <section className={w.stack} style={{ gap: 8 }} aria-label={ru ? "Облик этого мира" : "The look of this world"} data-look-step="">
      <span className={w.lead}><b>{ru ? "Облик этого мира" : "The look of this world"}</b></span>
      <p className={w.help}>{ru
        ? `Опиши своими словами, как выглядит этот мир: край, свет, погода, манера письма. По словам нарисуются три картинки (около ${price}); выбери ту, что подходит, — по ней будут рисоваться все картинки кампании. Потом это можно изменить в Настройках → Стиль мира.`
        : `Say in your own words how this world looks: the land, the light, the weather, the manner of painting. Three pictures are drawn from the words (about ${price}); pick the one that fits — every picture of this campaign follows it. You can change it later in Settings → World style.`}</p>
      <textarea rows={3} maxLength={LOOK_MAX_CHARS} value={words} onChange={(event) => { setWords(event.target.value); setSaved(false); }}
        aria-label={ru ? "Облик мира своими словами" : "The world's look in your words"}
        placeholder={ru ? "Например: холодное северное побережье, солёные марши и сосновый лес под низким небом, как гравюры в старой книге путешествий"
          : "For example: a cold northern coast of salt marsh and pine forest under low cloud, like plates in an old travel book"} />
      <div className={w.row}>
        <button type="button" className={reg.btnGhost} disabled={!valid || !!busy} onClick={() => void draw()}>
          {busy === "draw" ? (ru ? "Рисую три картинки…" : "Drawing three pictures…") : made ? (ru ? "Нарисовать заново" : "Draw again") : (ru ? "Нарисовать три облика" : "Draw three looks")}</button>
      </div>
      {made && (
        <div role="radiogroup" aria-label={ru ? "Три облика" : "Three looks"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
          {made.candidates.map((row, index) => (
            <button key={row.id} type="button" role="radio" aria-checked={picked === row.id} className={reg.choice} onClick={() => { setPicked(row.id); setSaved(false); }}
              style={{ padding: 4, outline: picked === row.id ? "2px solid #c89b4a" : undefined }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture just drawn (a data URL) or the preview's fixture */}
              <img src={row.dataUrl} width={row.width} height={row.height} alt={ru ? `Облик ${index + 1}` : `Look ${index + 1}`} style={{ width: "100%", height: "auto", display: "block" }} />
            </button>
          ))}
        </div>
      )}
      {made && (
        <div className={w.row}>
          <button type="button" className={reg.btnMain} disabled={!picked || !!busy || saved} onClick={() => void save()}>
            {busy === "save" ? (ru ? "Сохраняю…" : "Saving…") : (ru ? "Взять этот облик" : "Use this look")}</button>
          {saved && <span className={w.help} role="status">{ru ? "Сохранено: картинки кампании рисуются в этом облике." : "Saved: this campaign's pictures follow this look."}</span>}
        </div>
      )}
      {saved && palette && (
        <div className={w.stack} style={{ gap: 4 }} data-look-palette="">
          <span className={w.help}>{ru
            ? `Палитра мира — её цвета получат обе кисти, а по этому облику один раз нарисуется карта мира сверху (около ${twinPrice}).`
            : `The world's palette — both painters are given these colours, and a map of this world from above is drawn once from this look (about ${twinPrice}).`}</span>
          <div role="list" aria-label={ru ? "Палитра мира" : "The world's palette"} style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {palette.map((row) => (
              <span key={row.hex} role="listitem" title={`${colourName(row.hex)} · ${row.hex}`} aria-label={`${colourName(row.hex)} ${row.hex}`}
                style={{ width: 28, height: 28, borderRadius: 4, background: row.hex, border: "1px solid rgba(200, 162, 90, 0.5)", display: "inline-block" }} />
            ))}
          </div>
        </div>
      )}
      {error && <p className={w.help} role="alert">{error}</p>}
    </section>
  );
}
