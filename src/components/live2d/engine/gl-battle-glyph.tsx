import type { MarkGlyph } from "@/lib/live2d/engine/effects";
import { GLYPHS } from "@/lib/live2d-gl/effects-glyphs";

/** EFFECTS_1: a condition mark beside a figure — the glyph drawn from its paths (no icon file), its word as the title. */
export function MarkGlyphIcon({ glyph, size, ru }: { glyph: MarkGlyph; size: number; ru: boolean }) {
  const row = GLYPHS[glyph];
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} role="img" aria-label={row.title[ru ? 0 : 1]} data-glyph={glyph}>
      <title>{row.title[ru ? 0 : 1]}</title>
      {row.parts.map((part, i) => <path key={i} d={part.d} fill={part.fill ?? "none"} stroke={part.stroke} strokeWidth={part.width} strokeLinecap="round" />)}
    </svg>
  );
}
