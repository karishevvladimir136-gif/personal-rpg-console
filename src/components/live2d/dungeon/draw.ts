// DUNGEON_1 Parts 1 and 3: the level drawn top-down from the player's payload alone (never the level record): stone
// where the torch shows it, the remembered part in cold ink, nothing where nobody has looked. Light is drawn as light
// — warm pools round each flame, cut to the cells seen now — and a door shows its state, a stair its direction.
// Pure canvas 2D (no WebGL pass, so it never contends with the battle and place renderers).
import type { DungeonView } from "../../../lib/live2d/dungeon/view";

export type DungeonFrame = { x0: number; y0: number; cell: number; width: number; height: number };
export type DungeonDrawOptions = {
  /** The painting of the level, cut on the server to the cells the party knows (Part 3); null: drawn in ink. */
  painting?: CanvasImageSource | null;
  hover?: [number, number] | null;
  path?: [number, number][] | null;
  accent?: string;
};

const INK = {
  void: "#0b0a09", rock: "#2b2723", rockEdge: "#46403a", floor: "#8b7b63", floorDim: "#5e5444", water: "#2e5266", rubble: "#6b604f",
  memoryFloor: "#3e4350", memoryRock: "#1e2026", memoryWater: "#27354a", memoryLine: "#5b6475",
  door: "#7a4f2a", doorEdge: "#2a1a0d", lock: "#d6b25a", stair: "#c9bca4", thing: "#e0b45c", foe: "#b8402f", hero: "#e2c16b", friend: "#6fb3a8",
  grid: "rgba(0,0,0,0.18)", path: "rgba(240,220,170,0.85)",
};

/** Where the level sits in a box of `width` × `height` CSS pixels. */
export function frameFor(view: Pick<DungeonView, "grid">, width: number, height: number): DungeonFrame {
  const cell = Math.min(width / view.grid.cols, height / view.grid.rows);
  return { cell, x0: Math.floor((width - cell * view.grid.cols) / 2), y0: Math.floor((height - cell * view.grid.rows) / 2), width, height };
}
export function cellAt(view: Pick<DungeonView, "grid">, frame: DungeonFrame, px: number, py: number): [number, number] | null {
  const x = Math.floor((px - frame.x0) / frame.cell), y = Math.floor((py - frame.y0) / frame.cell);
  return x >= 0 && y >= 0 && x < view.grid.cols && y < view.grid.rows ? [x, y] : null;
}

const at = (view: DungeonView, text: string, x: number, y: number) => (x < 0 || y < 0 || x >= view.grid.cols || y >= view.grid.rows ? " " : text[y * view.grid.cols + x]);
const openish = (ch: string) => ch === "." || ch === "~" || ch === ":" || ch === "/" || ch === "=" || ch === "+";

export function drawDungeon(ctx: CanvasRenderingContext2D, view: DungeonView, frame: DungeonFrame, options: DungeonDrawOptions = {}): void {
  const { cell, x0, y0 } = frame;
  const px = (x: number) => x0 + x * cell, py = (y: number) => y0 + y * cell;
  ctx.save();
  ctx.fillStyle = INK.void;
  ctx.fillRect(0, 0, frame.width, frame.height);
  const { cols, rows } = view.grid;
  // 1. The ground: the painting where there is one (already cut to the known cells), else ink by kind.
  if (options.painting) {
    // The delivered picture is cut to the end of a walk. Earlier steps can know fewer cells.
    const known = new Path2D();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (view.fog[y * cols + x] !== "0") known.rect(px(x), py(y), cell, cell);
    }
    ctx.save(); ctx.clip(known);
    ctx.drawImage(options.painting, px(0), py(0), cols * cell, rows * cell);
    ctx.restore();
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const ch = at(view, view.cells, x, y), fog = at(view, view.fog, x, y);
    if (ch === " " || fog === "0") continue;
    const memory = fog === "1";
    if (!options.painting) {
      ctx.fillStyle = ch === "#" ? (memory ? INK.memoryRock : INK.rock) : ch === "~" ? (memory ? INK.memoryWater : INK.water) : memory ? INK.memoryFloor : INK.floor;
      ctx.fillRect(px(x), py(y), cell, cell);
      if (ch === ":") { ctx.fillStyle = memory ? INK.memoryLine : INK.rubble; for (const [dx, dy] of [[0.25, 0.3], [0.62, 0.55], [0.4, 0.78]]) { ctx.beginPath(); ctx.arc(px(x) + dx * cell, py(y) + dy * cell, cell * 0.09, 0, Math.PI * 2); ctx.fill(); } }
    }
    // the remembered part of a painting, cold and flat (the ink above has its own memory tones)
    if (memory && options.painting) { ctx.fillStyle = "rgba(20,26,40,0.62)"; ctx.fillRect(px(x), py(y), cell, cell); }
  }
  // 2. The light, drawn as light: dim cells darker, warm pools round the flames, cut to the cells seen now.
  const seenPath = new Path2D();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (at(view, view.fog, x, y) === "2") seenPath.rect(px(x), py(y), cell, cell);
  ctx.save();
  ctx.clip(seenPath);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (at(view, view.fog, x, y) !== "2") continue;
    const light = at(view, view.light, x, y);
    if (light !== "2") { ctx.fillStyle = light === "1" ? "rgba(8,6,4,0.42)" : "rgba(8,6,4,0.7)"; ctx.fillRect(px(x), py(y), cell, cell); }
  }
  ctx.globalCompositeOperation = "lighter";
  for (const lamp of view.lamps) {
    const cx = px(lamp.x) + cell / 2, cy = py(lamp.y) + cell / 2;
    const reach = (lamp.dimRadiusFeet / view.grid.feetPerCell) * cell, bright = (lamp.radiusFeet / view.grid.feetPerCell) * cell;
    const warm = lamp.kind === "fungus" ? "90,170,140" : lamp.kind === "magic" ? "140,160,255" : lamp.kind === "daylight" ? "200,200,190" : "255,170,80";
    const glow = ctx.createRadialGradient(cx, cy, cell * 0.2, cx, cy, Math.max(reach, cell));
    glow.addColorStop(0, `rgba(${warm},0.34)`);
    glow.addColorStop(Math.min(0.95, bright / Math.max(reach, 1)), `rgba(${warm},0.12)`);
    glow.addColorStop(1, `rgba(${warm},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
  }
  ctx.globalCompositeOperation = "source-over";
  // the grid on the floor the party sees (5-ft squares to count by)
  ctx.strokeStyle = INK.grid;
  ctx.lineWidth = 1;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (at(view, view.fog, x, y) === "2" && at(view, view.cells, x, y) !== "#") ctx.strokeRect(px(x) + 0.5, py(y) + 0.5, cell - 1, cell - 1);
  ctx.restore();
  // 3. The walls' edge where rock meets known floor (the plan's line).
  ctx.strokeStyle = INK.rockEdge;
  ctx.lineWidth = Math.max(1, cell * 0.08);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (at(view, view.cells, x, y) !== "#") continue;
    const memory = at(view, view.fog, x, y) === "1";
    ctx.strokeStyle = memory ? INK.memoryLine : INK.rockEdge;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!openish(at(view, view.cells, x + dx, y + dy))) continue;
      ctx.beginPath();
      const ex = dx === 1 ? px(x + 1) : dx === -1 ? px(x) : px(x), ey = dy === 1 ? py(y + 1) : dy === -1 ? py(y) : py(y);
      ctx.moveTo(ex, ey);
      ctx.lineTo(dx !== 0 ? ex : ex + cell, dy !== 0 ? ey : ey + cell);
      ctx.stroke();
    }
  }
  // 4. Features (cover, difficult ground) on known cells.
  for (const feature of view.features) for (const [x, y] of feature.cells) {
    const memory = at(view, view.fog, x, y) === "1";
    ctx.fillStyle = memory ? "rgba(120,130,150,0.5)" : feature.kind === "difficult" ? "rgba(70,60,40,0.55)" : "rgba(52,40,26,0.85)";
    const inset = feature.kind === "difficult" ? 0.1 : 0.22;
    ctx.fillRect(px(x) + cell * inset, py(y) + cell * inset, cell * (1 - 2 * inset), cell * (1 - 2 * inset));
  }
  // 5. Doors as last seen: a plank across the way; open, a leaf against the jamb; locked, a keyhole.
  for (const door of view.doors) {
    const horizontalWay = openish(at(view, view.cells, door.x - 1, door.y)) || openish(at(view, view.cells, door.x + 1, door.y));
    const x = px(door.x), y = py(door.y), memory = !door.seen;
    ctx.fillStyle = memory ? INK.memoryLine : INK.door;
    ctx.strokeStyle = INK.doorEdge;
    ctx.lineWidth = Math.max(1, cell * 0.06);
    if (door.state === "open") {
      if (horizontalWay) ctx.fillRect(x + cell * 0.1, y, cell * 0.8, cell * 0.16); else ctx.fillRect(x, y + cell * 0.1, cell * 0.16, cell * 0.8);
    } else {
      if (horizontalWay) { ctx.fillRect(x + cell * 0.34, y + cell * 0.04, cell * 0.32, cell * 0.92); ctx.strokeRect(x + cell * 0.34, y + cell * 0.04, cell * 0.32, cell * 0.92); }
      else { ctx.fillRect(x + cell * 0.04, y + cell * 0.34, cell * 0.92, cell * 0.32); ctx.strokeRect(x + cell * 0.04, y + cell * 0.34, cell * 0.92, cell * 0.32); }
      if (door.state === "locked") { ctx.fillStyle = INK.lock; ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.1, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // 6. Ways off the level: treads and the direction.
  for (const exit of view.exits) {
    const x = px(exit.x), y = py(exit.y);
    ctx.strokeStyle = at(view, view.fog, exit.x, exit.y) === "1" ? INK.memoryLine : INK.stair;
    ctx.lineWidth = Math.max(1, cell * 0.06);
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + cell * 0.18, y + (cell * i) / 4); ctx.lineTo(x + cell * 0.82, y + (cell * i) / 4); ctx.stroke(); }
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = `${Math.round(cell * 0.6)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(exit.direction === "down" ? "▼" : "▲", x + cell / 2, y + cell / 2);
  }
  // 7. Things the party has seen (remembered ones stay, as furniture does).
  for (const thing of view.things) {
    const cx = px(thing.x) + cell / 2, cy = py(thing.y) + cell / 2, r = cell * 0.22;
    ctx.fillStyle = thing.seen ? INK.thing : INK.memoryLine;
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.fill();
  }
  // 8. The last walk and the walk being chosen.
  const trail = (cells: [number, number][], color: string, dash: number[]) => {
    if (cells.length < 2) return;
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, cell * 0.08); ctx.setLineDash(dash);
    ctx.beginPath();
    cells.forEach(([x, y], i) => (i ? ctx.lineTo(px(x) + cell / 2, py(y) + cell / 2) : ctx.moveTo(px(x) + cell / 2, py(y) + cell / 2)));
    ctx.stroke(); ctx.setLineDash([]);
  };
  if (view.lastWalk) trail(view.lastWalk.cells, "rgba(200,190,170,0.35)", [cell * 0.15, cell * 0.2]);
  if (options.path) trail(options.path, INK.path, [cell * 0.25, cell * 0.15]);
  if (options.hover) { ctx.strokeStyle = options.accent ?? INK.hero; ctx.lineWidth = 2; ctx.strokeRect(px(options.hover[0]) + 1, py(options.hover[1]) + 1, cell - 2, cell - 2); }
  // 9. People: the party where they stand, the foes in sight (no one stands on a remembered cell).
  const disc = (x: number, y: number, initials: string, fill: string, ring: string) => {
    const cx = px(x) + cell / 2, cy = py(y) + cell / 2, r = cell * 0.4;
    const tone = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    tone.addColorStop(0, ring + "bf"); tone.addColorStop(0.36, fill); tone.addColorStop(1, "#100f0e");
    ctx.save(); ctx.shadowColor = "#0a0908"; ctx.shadowBlur = Math.min(8, r * 0.45); ctx.shadowOffsetY = 2;
    ctx.fillStyle = tone; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = ring; ctx.lineWidth = Math.max(1.5, cell * 0.08); ctx.stroke();
    ctx.fillStyle = "#f4ead8"; ctx.font = `600 ${Math.round(cell * 0.36)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (cell >= 18) ctx.fillText(initials, cx, cy + cell * 0.02, cell * 0.68);
  };
  // A pearl and a shoulder line mark a potential conversation, distinct in both colour and silhouette.
  for (const person of view.people ?? []) {
    const cx = px(person.x) + cell / 2, cy = py(person.y) + cell / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(cell, cell);
    ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.arc(0, 0, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = "#192632"; ctx.fill(); ctx.strokeStyle = "#c1d3dc"; ctx.stroke();
    ctx.fillStyle = "#e7ebec";
    ctx.beginPath(); ctx.arc(0, -0.105, 0.109, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.225, 0.19); ctx.quadraticCurveTo(0, -0.13, 0.225, 0.19);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const foe of view.foes) disc(foe.x, foe.y, foe.initials, "#3a1712", INK.foe);
  for (const person of [...view.party].reverse()) {
    disc(person.x, person.y, person.initials, "#1d1a16", person.hero ? INK.hero : INK.friend);
    if (person.light) { ctx.fillStyle = "#ffcf6a"; ctx.beginPath(); ctx.arc(px(person.x) + cell * 0.82, py(person.y) + cell * 0.18, cell * 0.1, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
