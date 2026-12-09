import type { SightKind } from "@/lib/gameplay/things-in-sight";

// MAPS_2 Part 3: the mark of a thing in sight on the place from above — one plain glyph per kind (a hull and a mast, a
// cart on two wheels, a paw, a figure, a box, a flame), drawn in the marker's own colour. MERGE_ROUND_2 decision 3: a
// sound is heard, not seen — three open arcs, no body, turned (`turn`, degrees clockwise from east) the way it comes from.
export function SightGlyph({ kind, size, turn = 0 }: { kind: SightKind; size: number; turn?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (kind) {
    case "boat": return <svg {...common}><path d="M3 15h18l-3 4H6z" fill="currentColor" fillOpacity="0.35" /><path d="M12 4v11M12 5l5 8h-5" /></svg>;
    case "cart": return <svg {...common}><path d="M3 8h14v6H3z" fill="currentColor" fillOpacity="0.3" /><path d="M17 11h4" /><circle cx="7" cy="17" r="2.4" /><circle cx="14" cy="17" r="2.4" /></svg>;
    case "animal": return <svg {...common}><ellipse cx="12" cy="15.5" rx="4.2" ry="3.6" fill="currentColor" fillOpacity="0.45" /><circle cx="6.2" cy="10" r="1.8" /><circle cx="9.6" cy="6.6" r="1.8" /><circle cx="14.4" cy="6.6" r="1.8" /><circle cx="17.8" cy="10" r="1.8" /></svg>;
    case "person": return <svg {...common}><circle cx="12" cy="7.5" r="3.4" fill="currentColor" fillOpacity="0.35" /><path d="M5 20c.6-4 3.4-6.4 7-6.4s6.4 2.4 7 6.4" /></svg>;
    case "sound": return <svg {...common} style={{ transform: `rotate(${turn}deg)` }} data-turn={turn}><circle cx="5" cy="12" r="1.6" fill="currentColor" /><path d="M9 8.5a5 5 0 0 1 0 7" /><path d="M12.5 5.5a9.5 9.5 0 0 1 0 13" strokeOpacity="0.8" /><path d="M16 2.8a13.5 13.5 0 0 1 0 18.4" strokeOpacity="0.55" /></svg>;
    case "light": return <svg {...common}><path d="M12 3c2.6 3.6 4.4 6.2 4.4 9.2A4.4 4.4 0 0 1 7.6 12.2C7.6 9.2 9.4 6.6 12 3z" fill="currentColor" fillOpacity="0.45" /><path d="M12 21v-3" /></svg>;
    default: return <svg {...common}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" fill="currentColor" fillOpacity="0.3" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></svg>;
  }
}
