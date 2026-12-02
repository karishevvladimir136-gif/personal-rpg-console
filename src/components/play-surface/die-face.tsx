import { dieGlyph, pointsAttr } from "./dice-glyphs";
import k from "./surface-cards.module.css";

// MERGE_PLAY_2 amendment 9: one die face in its own shape (dice-glyphs.ts), the rolled number on its front face. A size
// the glyphs do not know (or a damage roll whose dice the record does not name) is a plain plate with the number.
export function DieFace({ sides, value, size = 64, tone }: { sides: number | null; value: number | null; size?: number; tone?: "crit" | "fumble" | "damage" | null }) {
  const glyph = dieGlyph(sides);
  const label = value === null ? "?" : String(value);
  if (!glyph) {
    return (
      <span className={k.plate} data-tone={tone ?? undefined} style={{ width: size, height: size, fontSize: Math.max(13, Math.round(size * 0.42)) }} aria-hidden="true">{label}</span>
    );
  }
  // The number shrinks a little for two digits so it stays on its face, never under 13 px as drawn.
  const fontSize = Math.max((13 * 100) / size, glyph.label.size - (label.length > 1 ? 4 : 0));
  return (
    <svg className={k.die} data-sides={glyph.sides} data-tone={tone ?? undefined} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <polygon className={k.dieBody} points={pointsAttr(glyph.outline)} />
      {glyph.facets.map((line, index) => <polyline key={index} className={k.dieEdge} points={pointsAttr(line)} />)}
      <text className={k.dieNumber} x={glyph.label.x} y={glyph.label.y} fontSize={fontSize} textAnchor="middle">{label}</text>
    </svg>
  );
}
