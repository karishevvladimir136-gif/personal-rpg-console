"use client";

import { useEffect, useRef } from "react";
import type { PublicWorld } from "@/lib/world/sheet-public";
import { createWorldRenderer } from "@/lib/live2d-gl/world-renderer";

/** WORLD_1 Part 4: the world as the painter is given it — the engine's flat render (no fog, no frame, no box, no names),
 * on a canvas of the asked size that keeps its buffer, so a script can read it out. Synthetic previews only. */
export function WorldSketch({ world, width, height, targets }: { world: PublicWorld; width: number; height: number; /** What the pins pass will be asked for (JSON), read out with the picture. */ targets: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const renderer = createWorldRenderer(element, { sketch: true, preserve: true });
    if (!renderer) return;
    renderer.setWorld(world);
    renderer.setBoxShown(false);
    renderer.setRect({ width, height, dpr: 1, x: 0, y: 0, w: width, h: height });
    let frame = 0;
    const tick = () => { if (renderer.frame()) element.dataset.ready = "1"; else frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); renderer.destroy(); };
  }, [world, width, height]);
  return <canvas ref={canvas} data-testid="world-sketch" data-targets={targets} style={{ display: "block", width, height, imageRendering: "pixelated" }} />;
}
