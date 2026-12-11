"use client";

import { useEffect, useMemo, useRef } from "react";
import { anchorFor } from "@/lib/visual-frame/pictures";
import { kindTokens } from "@/lib/visual-frame/foe-kinds";
import type { usePictures } from "../registry/live-frames";

// MAPS_2 Part 2: what the discs carry — a person's portrait (the board's portrait anchor), a foe kind's token (the
// board's `token` picture of that kind) — and the one ask for the open fight's kinds that have none yet. The server
// decides (the autopilot on, fal, the cap, one try per kind per style); the screen only asks once per set of kinds.

type Pictures = ReturnType<typeof usePictures>;
export type DiscPicture = { id: string; url: string };

/** The ready portrait of a person, by record (same-origin URL), or null. */
export function usePortraitPictures(pictures: Pictures): (entityId: string) => DiscPicture | null {
  return useMemo(() => (entityId: string) => {
    if (!pictures) return null;
    const picture = anchorFor(pictures.board, { kind: "entity", id: entityId }, "portrait").picture;
    const url = picture ? pictures.urlFor(picture) : null;
    return picture && url ? { id: picture.id, url } : null;
  }, [pictures]);
}

/** The ready token of a foe kind, or null. MERGE_ROUND_4 item 4: the grid draws the 64-px token stored beside the
 * model's PNG (the full picture for an old row; the server decides). */
export function useKindTokenPictures(pictures: Pictures): (kind: string) => DiscPicture | null {
  return useMemo(() => {
    const tokens = pictures ? kindTokens(pictures.board) : new Map();
    return (kind: string) => {
      const picture = tokens.get(kind);
      const url = picture && pictures ? pictures.tokenUrlFor(picture) : null;
      return picture && url ? { id: picture.id, url } : null;
    };
  }, [pictures]);
}

/** Asks the server once for the tokens of these kinds (none while the autopilot is off or not on fal, in the preview, or
 * before the board is read); a failed ask may be made again. */
export function useKindTokenAsk(pictures: Pictures, missing: readonly string[]) {
  const asked = useRef(new Set<string>());
  const key = [...missing].sort().join("|");
  const autopilot = pictures?.board.settings.autopilot;
  const allowed = !!pictures && pictures.loaded && !pictures.preview && !!autopilot?.enabled && autopilot.provider === "fal";
  const send = pictures?.send;
  useEffect(() => {
    if (!allowed || !key || !send || asked.current.has(key)) return;
    asked.current.add(key);
    void send("pictures.kinds", {}).catch(() => { asked.current.delete(key); });
  }, [allowed, key, send]);
}
