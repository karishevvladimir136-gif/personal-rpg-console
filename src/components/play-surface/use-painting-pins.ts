"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readJson } from "@/lib/persistence/client";
import { parsePinPass, type PinPass } from "@/lib/live2d/pins";

// MAPS_2 Part 1: the pins pass of the painting on screen. The server runs it once a painting lands and keeps it on the
// painting's row (the pictures board brings it back with the row's review); a painting from before the stage has none,
// and the first showing asks for it once (POST /api/place/pins — the server runs it once and joins a second ask). The
// answer is kept here until the board has it.

type Ask = { campaignId: string; locationId: string | null; pictureId: string | null; known: boolean };

export function usePaintingPins({ campaignId, locationId, pictureId, known }: Ask) {
  const [passes, setPasses] = useState<ReadonlyMap<string, PinPass>>(() => new Map());
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!locationId || !pictureId || known || asked.current.has(pictureId)) return;
    asked.current.add(pictureId);
    let alive = true;
    void readJson("/api/place/pins", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ campaignId, input: { locationId } }) })
      .then((value: unknown) => {
        const pass = parsePinPass((value as { pass?: unknown } | null)?.pass);
        if (alive && pass) setPasses((was) => new Map(was).set(pass.pictureId, pass));
      }, () => { /* no pass: the pins stay on the sketch */ });
    return () => { alive = false; };
  }, [campaignId, locationId, pictureId, known]);
  return useCallback((id: string) => passes.get(id) ?? null, [passes]);
}
