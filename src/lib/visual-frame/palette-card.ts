// MERGE_PLAY_2 a4.1 / a4.3: the palette card — how a campaign's palette and its reference's mean saturation and value
// are kept with the campaign's media. The media bucket holds pictures only, so the numbers are a small picture: a 9 × 2
// RGB PNG beside the reference (`styles/<id>/palette.png`). Row 0: the eight swatches as they are; pixel (8, 0) the mean
// saturation as 16 bits (R high, G low), B the swatch count. Row 1: pixel (i, 1) swatch i's share as 16 bits; pixel
// (8, 1) the mean value as 16 bits, B the card's version. Lossless; written and read on the server (node:zlib).
import { deflateSync, inflateSync } from "node:zlib";
import { hexOf, isUnit, parsePalette, rgbOfHex, type LookStats, type Swatch } from "./palette.ts";

const WIDTH = 9, HEIGHT = 2, VERSION = 1;
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
const word = (unit: number) => { const n = Math.round(Math.min(1, Math.max(0, unit)) * 65535); return [n >> 8, n & 255]; };
const unword = (hi: number, lo: number) => Math.round(((hi << 8) | lo) / 65535 * 1000) / 1000;

export function encodePaletteCard(palette: readonly Swatch[], stats: LookStats): Uint8Array {
  const rows = new Uint8Array(HEIGHT * (1 + WIDTH * 3));
  const put = (x: number, y: number, rgb: readonly number[]) => rows.set(rgb, y * (1 + WIDTH * 3) + 1 + x * 3);
  palette.slice(0, 8).forEach((row, i) => { put(i, 0, rgbOfHex(row.hex) ?? [0, 0, 0]); put(i, 1, [...word(row.share), 0]); });
  put(8, 0, [...word(stats.saturation), Math.min(8, palette.length)]);
  put(8, 1, [...word(stats.value), VERSION]);
  const header = new Uint8Array(13);
  new DataView(header.buffer).setUint32(0, WIDTH);
  new DataView(header.buffer).setUint32(4, HEIGHT);
  header.set([8, 2, 0, 0, 0], 8);
  const parts = [Uint8Array.from(SIGNATURE), chunk("IHDR", header), chunk("IDAT", new Uint8Array(deflateSync(rows))), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((sum, row) => sum + row.length, 0));
  let at = 0;
  for (const row of parts) { out.set(row, at); at += row.length; }
  return out;
}

/** The card's numbers, or null for anything that is not a card this code wrote (any other size, filter or version). */
export function decodePaletteCard(bytes: Uint8Array): ({ palette: Swatch[] } & LookStats) | null {
  try {
    if (bytes.length < 45 || !SIGNATURE.every((v, i) => bytes[i] === v)) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const idat: Uint8Array[] = [];
    let at = 8, ok = false;
    while (at + 12 <= bytes.length) {
      const length = view.getUint32(at), type = String.fromCharCode(...bytes.subarray(at + 4, at + 8)), data = bytes.subarray(at + 8, at + 8 + length);
      if (crc32(bytes.subarray(at + 4, at + 8 + length)) !== view.getUint32(at + 8 + length)) return null;
      if (type === "IHDR") ok = view.getUint32(at + 8) === WIDTH && view.getUint32(at + 12) === HEIGHT && data[8] === 8 && data[9] === 2 && data[12] === 0;
      if (type === "IDAT") idat.push(data);
      if (type === "IEND") break;
      at += 12 + length;
    }
    if (!ok || !idat.length) return null;
    const joined = new Uint8Array(idat.reduce((sum, row) => sum + row.length, 0));
    let offset = 0;
    for (const row of idat) { joined.set(row, offset); offset += row.length; }
    const rows = new Uint8Array(inflateSync(joined));
    const stride = 1 + WIDTH * 3;
    if (rows.length !== HEIGHT * stride || rows[0] !== 0 || rows[stride] !== 0) return null;
    const px = (x: number, y: number) => rows.subarray(y * stride + 1 + x * 3, y * stride + 4 + x * 3);
    const count = px(8, 0)[2], version = px(8, 1)[2];
    if (version !== VERSION || count < 1 || count > 8) return null;
    const palette = parsePalette(Array.from({ length: count }, (_, i) => ({ hex: hexOf([...px(i, 0)]), share: unword(px(i, 1)[0], px(i, 1)[1]) })));
    const saturation = unword(px(8, 0)[0], px(8, 0)[1]), value = unword(px(8, 1)[0], px(8, 1)[1]);
    if (!palette || !isUnit(saturation) || !isUnit(value)) return null;
    return { palette, saturation, value };
  } catch {
    return null;
  }
}
