/** Shared logical-screen constants and Bayer dithering matrix (used by art + render). */

export const W = 160;
export const H = 240;

/** 4×4 ordered-dither matrix (values 0..15) for the pixel-art sky gradient. */
export const BAYER: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Tiny 3×5 pixel font used for all in-canvas text. */
export const GLYPHS: Record<string, string> = {
  A: "010/101/111/101/101",
  B: "110/101/110/101/110",
  C: "011/100/100/100/011",
  D: "110/101/101/101/110",
  E: "111/100/110/100/111",
  F: "111/100/110/100/100",
  G: "011/100/101/101/011",
  H: "101/101/111/101/101",
  I: "111/010/010/010/111",
  J: "001/001/001/101/010",
  K: "101/101/110/101/101",
  L: "100/100/100/100/111",
  M: "101/111/111/101/101",
  N: "110/101/101/101/101",
  O: "010/101/101/101/010",
  P: "110/101/110/100/100",
  Q: "010/101/101/110/011",
  R: "110/101/110/101/101",
  S: "011/100/010/001/110",
  T: "111/010/010/010/010",
  U: "101/101/101/101/111",
  V: "101/101/101/101/010",
  W: "101/101/111/111/101",
  X: "101/101/010/101/101",
  Y: "101/101/010/010/010",
  Z: "111/001/010/100/111",
  "0": "111/101/101/101/111",
  "1": "010/110/010/010/111",
  "2": "111/001/111/100/111",
  "3": "111/001/011/001/111",
  "4": "101/101/111/001/001",
  "5": "111/100/111/001/111",
  "6": "111/100/111/101/111",
  "7": "111/001/010/010/010",
  "8": "111/101/111/101/111",
  "9": "111/101/111/001/111",
  "!": "010/010/010/000/010",
  ".": "000/000/000/000/010",
  "-": "000/000/111/000/000",
  ":": "000/010/000/010/000",
  "/": "001/001/010/100/100",
  "?": "110/001/010/000/010",
  " ": "000/000/000/000/000",
  "+": "000/010/111/010/000",
  "x": "000/101/010/101/000",
};

const GLYPH_CACHE: Record<string, string[]> = {};

function glyphRows(ch: string): string[] {
  const cached = GLYPH_CACHE[ch];
  if (cached) return cached;
  const rows = (GLYPHS[ch] ?? GLYPHS["?"] ?? "111/101/101/101/111").split("/");
  GLYPH_CACHE[ch] = rows;
  return rows;
}

export function textWidth(text: string, scale = 1): number {
  return text.length * 4 * scale - scale;
}

/** Draw uppercase pixel text; returns its pixel width. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  colour: string,
  scale = 1,
  align: "left" | "center" | "right" = "left",
): number {
  const s = text.toUpperCase();
  const w = textWidth(s, scale);
  let cx = align === "right" ? Math.round(x - w) : align === "center" ? Math.round(x - w / 2) : Math.round(x);
  const top = Math.round(y);
  ctx.fillStyle = colour;
  for (const ch of s) {
    const rows = glyphRows(ch);
    for (let ry = 0; ry < 5; ry++) {
      const row = rows[ry] ?? "";
      for (let rx = 0; rx < 3; rx++) {
        if (row[rx] === "1") ctx.fillRect(cx + rx * scale, top + ry * scale, scale, scale);
      }
    }
    cx += 4 * scale;
  }
  return w;
}
