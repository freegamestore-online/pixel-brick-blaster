import { GLYPHS } from "./render-helpers";

/**
 * The brick-built pixel logo: every "pixel" of the 3×5 title font is drawn as
 * a beveled mini brick in a rainbow ramp. Plain .ts module so the hardcoded
 * retro palette stays out of TSX files.
 */
const LOGO_TEXT = "PIXEL BRICK BLASTER";
const LOGO_RAMP = ["#ff5d5d", "#ffb347", "#9be564", "#4de2f5", "#b38cff"];
const BLOCK = 8;
const PAD = 4;

export function drawLogo(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cols = LOGO_TEXT.length * 4 - 1;
  const rows = 5;
  canvas.width = cols * BLOCK + PAD * 2 + 4;
  canvas.height = rows * BLOCK + PAD * 2 + 4;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const mask = new Uint8Array(cols * rows);
  let cx = 0;
  for (const ch of LOGO_TEXT) {
    const glyph = (GLYPHS[ch] ?? GLYPHS["?"] ?? "").split("/");
    for (let ry = 0; ry < 5; ry++) {
      const row = glyph[ry] ?? "";
      for (let rx = 0; rx < 3; rx++) {
        if (row[rx] === "1") mask[ry * cols + cx + rx] = 1;
      }
    }
    cx += 4;
  }

  // Drop-shadow bricks
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (mask[y * cols + x]) ctx.fillRect(PAD + x * BLOCK + 3, PAD + y * BLOCK + 3, BLOCK - 1, BLOCK - 1);
    }
  }
  // Coloured bricks with bevel highlights
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!mask[y * cols + x]) continue;
      const colour = LOGO_RAMP[Math.min(LOGO_RAMP.length - 1, Math.floor((x / cols) * LOGO_RAMP.length))] ?? "#ff5d5d";
      const bx = PAD + x * BLOCK;
      const by = PAD + y * BLOCK;
      const bw = BLOCK - 1;
      const bh = BLOCK - 1;
      ctx.fillStyle = colour;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.fillRect(bx, by, bw, 1);
      ctx.fillRect(bx, by, 1, bh);
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(bx, by + bh - 1, bw, 1);
      ctx.fillRect(bx + bw - 1, by, 1, bh);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(bx + Math.floor(bw / 2), by + Math.floor(bh / 2), 1, 1);
    }
  }
}
