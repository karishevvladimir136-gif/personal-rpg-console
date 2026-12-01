// ENGINE_2D_0 Part C: where the grid sits in the canvas — the same rule as the
// Godot scene (cell = the largest whole number of device pixels that fits, the
// grid centred), so one click check measures all three renderers.
export type GridLayout = { width: number; height: number; dpr: number; cell: number; ox: number; oy: number; cols: number; rows: number };

export function gridLayout(widthCss: number, heightCss: number, dpr: number, cols: number, rows: number): GridLayout {
  const width = Math.max(1, Math.round(widthCss * dpr)), height = Math.max(1, Math.round(heightCss * dpr));
  const cell = Math.max(1, Math.floor(Math.min(width / cols, height / rows)));
  return { width, height, dpr, cell, ox: Math.floor((width - cols * cell) / 2), oy: Math.floor((height - rows * cell) / 2), cols, rows };
}

/** The cell under a point given in CSS pixels from the canvas's top-left; null outside the grid. */
export function cellAtPoint(layout: GridLayout, xCss: number, yCss: number): { x: number; y: number } | null {
  const x = Math.floor((xCss * layout.dpr - layout.ox) / layout.cell), y = Math.floor((yCss * layout.dpr - layout.oy) / layout.cell);
  return x >= 0 && y >= 0 && x < layout.cols && y < layout.rows ? { x, y } : null;
}

/** A cell's centre in CSS pixels, for the text overlay. */
export function cellCentreCss(layout: GridLayout, x: number, y: number): { left: number; top: number; size: number } {
  return { left: (layout.ox + (x + 0.5) * layout.cell) / layout.dpr, top: (layout.oy + (y + 0.5) * layout.cell) / layout.dpr, size: layout.cell / layout.dpr };
}
