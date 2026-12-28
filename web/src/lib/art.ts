/**
 * Pixel-art sprite sheet for Pixel Brick Blaster. Every sprite is generated
 * from pixel maps in code — no image files, no fonts, no licensing worries,
 * and the whole art set costs just a few hundred bytes of JavaScript.
 */
import { BAYER, H, W } from "./render-helpers";

export const BRICK_PALETTE = ["#ff5d5d", "#ffb347", "#9be564", "#4de2f5", "#b38cff"] as const;

export function brickColour(index: number): string {
  const n = BRICK_PALETTE.length;
  return BRICK_PALETTE[((index % n) + n) % n] ?? "#ff5d5d";
}

export interface PixelArt {
  brick: HTMLCanvasElement[];
  hard: HTMLCanvasElement;
  damaged: HTMLCanvasElement;
  steel: HTMLCanvasElement;
  ball: HTMLCanvasElement;
  paddle: HTMLCanvasElement;
  paddleWide: HTMLCanvasElement;
  capsuleW: HTMLCanvasElement;
  capsuleM: HTMLCanvasElement;
  heartFull: HTMLCanvasElement;
  heartEmpty: HTMLCanvasElement;
  plus: HTMLCanvasElement;
  spark: HTMLCanvasElement;
  moon: HTMLCanvasElement;
  background: HTMLCanvasElement;
}

export interface Star {
  x: number;
  y: number;
  phase: number;
  speed: number;
  big: boolean;
}

/** Deterministic PRNG so the star field is identical on every run. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Twinkling starfield data (pure; drawn per frame by the renderer). */
export const STARS: readonly Star[] = (() => {
  const rng = mulberry32(20261228);
  const stars: Star[] = [];
  for (let i = 0; i < 56; i++) {
    const x = 3 + Math.floor(rng() * (W - 6));
    const y = 32 + Math.floor(rng() * 128);
    const phase = rng() * 6.28;
    const speed = 0.7 + rng() * 1.1;
    const big = rng() < 0.24;
    if (x > 110 && x < 152 && y > 122 && y < 168) continue; // keep clear of the moon
    stars.push({ x, y, phase, speed, big });
  }
  return stars;
})();

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Lighten (f > 0) or darken (f < 0) a #rrggbb colour. */
export function shade(hex: string, f: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (f >= 0) {
    return `rgb(${Math.round(r + (255 - r) * f)},${Math.round(g + (255 - g) * f)},${Math.round(b + (255 - b) * f)})`;
  }
  const k = 1 + f;
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}

function newCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Bake a pixel map (array of strings) into a canvas using a char → colour palette. */
export function bake(rows: readonly string[], palette: Record<string, string>): HTMLCanvasElement {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const c = newCanvas(w, h);
  const g = c.getContext("2d");
  if (!g) return c;
  for (let y = 0; y < h; y++) {
    const row = rows[y] ?? "";
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x] ?? ""];
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

// 16×8 brick templates: L=light M=mid D=dark S=deep W=white
const T_BRICK = [
  "LLLLLLLLLLLLLLLD",
  "LLMMMMMMMMMMMMDS",
  "LMMMMMMMMMMMMMDS",
  "LMMMMMMMMMMMMMDS",
  "LMMMMMMDMMMMMMDS",
  "LMMMMMMMMMMMMMDS",
  "DMMMMMMMMMMMMMDS",
  "DDDDDDDDDDDDDDDS",
];
const T_HARD = [
  "LLLLLLLLLLLLLLLD",
  "LLWMMMMMMMMMWMDS",
  "LLWMMMMMMMMMWMDS",
  "LLMMMMMMMMMMMMDS",
  "LMMMMMMMMMMMMMDS",
  "LMMMMMMMMMMMMMDS",
  "DMMMMMMMMMMMMMDS",
  "DDDDDDDDDDDDDDDS",
];
const T_BALL = [".WWW.", "WWWWL", "WWWLL", "WLLLM", ".LMM."];
const T_CAPSULE = [
  "...SSSSSSS...",
  "..SLLLLLLLS..",
  ".SLWMMMMMMDS.",
  ".SLWMMMMMMDS.",
  ".SLWMMMMMMDS.",
  ".SLMMMMMMMDS.",
  ".SLMMMMMMMDS.",
  "..SMMMMMMMS..",
  "...SSSSSSS...",
];
const ICON_WIDE = ["I...I", "II.II", "IIIII", "II.II", "I...I"];
const ICON_MULTI = ["II.II", "II.II", ".....", ".III.", ".III."];
const T_HEART = [".RR.RR.", "RLRRRRD", "RRRRRDD", ".RRRDD.", "..RDD..", "...D..."];
const T_PLUS = [".W.", "WWW", ".W."];
const T_SPARK = ["..W..", "..W..", "WWLWW", "..W..", "..W.."];

function bakeCapsule(palette: Record<string, string>, icon: readonly string[]): HTMLCanvasElement {
  const c = bake(T_CAPSULE, palette);
  const g = c.getContext("2d");
  if (!g) return c;
  g.fillStyle = "#0b1020";
  for (let y = 0; y < icon.length; y++) {
    const row = icon[y] ?? "";
    for (let x = 0; x < row.length; x++) {
      if (row[x] === "I") g.fillRect(4 + x, 2 + y, 1, 1);
    }
  }
  return c;
}

function bakeDamaged(hard: HTMLCanvasElement): HTMLCanvasElement {
  const c = newCanvas(hard.width, hard.height);
  const g = c.getContext("2d");
  if (!g) return c;
  g.drawImage(hard, 0, 0);
  g.fillStyle = "#0b1020";
  const cracks = [
    [7, 0], [7, 1], [8, 2], [8, 3], [7, 4], [7, 5], [8, 6],
    [9, 2], [10, 3], [11, 4], [12, 5], [12, 6], [4, 5], [5, 6],
  ];
  for (const [x, y] of cracks) g.fillRect(x ?? 0, y ?? 0, 1, 1);
  g.fillStyle = "rgba(16,22,40,0.3)";
  g.globalCompositeOperation = "source-atop";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function bakeSteel(): HTMLCanvasElement {
  const c = newCanvas(16, 8);
  const g = c.getContext("2d");
  if (!g) return c;
  g.drawImage(bake(T_HARD, { L: "#c3cee0", M: "#69768e", D: "#434d63", S: "#1e2638", W: "#eef3fb" }), 0, 0);
  g.fillStyle = "#1e2638";
  for (let x = 4; x <= 10; x += 3) {
    g.fillRect(x, 1, 1, 6);
    g.fillRect(x + 1, 2, 1, 4);
  }
  g.fillStyle = "#c9a24a";
  g.fillRect(7, 3, 2, 2);
  return c;
}

/** Ivory arcade paddle with cyan stripe, rivets and a gold centre light. */
export function bakePaddle(w: number): HTMLCanvasElement {
  const c = newCanvas(w, 8);
  const g = c.getContext("2d");
  if (!g) return c;
  const set = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  };
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < w; x++) {
      const cut = ((y === 0 || y === 7) && (x < 2 || x >= w - 2)) || ((y === 1 || y === 6) && (x < 1 || x >= w - 1));
      if (cut) continue;
      let col = "#d6cfba";
      if (y === 0) col = "#f4efe2";
      if (y === 7) col = "#8e8a7c";
      if (x === 0 || x === w - 1) col = y < 3 ? "#f4efe2" : "#8e8a7c";
      if ((x === 1 || x === w - 2) && y > 0 && y < 7) col = y < 4 ? "#f4efe2" : "#8e8a7c";
      if ((y === 2 || y === 3) && x >= 4 && x <= w - 5) col = y === 2 ? "#4de2f5" : "#1f9fb5";
      if (x === 2 && (y === 1 || y === 2)) col = "#ffffff";
      if ((x === 3 || x === w - 4) && y === 4) col = "#55524a";
      if (y === 4 && x >= Math.floor(w / 2) - 2 && x <= Math.floor(w / 2) + 1) col = "#ffd166";
      if (y === 6 && (x === 1 || x === w - 2)) col = "#6f6b5e";
      set(x, y, col);
    }
  }
  return c;
}

function bakeMoon(): HTMLCanvasElement {
  const c = newCanvas(16, 16);
  const g = c.getContext("2d");
  if (!g) return c;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      const inBig = dx * dx + dy * dy <= 7.2 * 7.2;
      const cx = x - 11.5;
      const cy = y - 5.5;
      const inCut = cx * cx + cy * cy <= 6.0 * 6.0;
      if (inBig && !inCut) {
        const d = Math.sqrt(dx * dx + dy * dy) / 7.2;
        g.fillStyle = d > 0.82 ? "#d9a94e" : d > 0.55 ? "#f3cf7a" : "#fff0c2";
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

/** Bayer-dithered indigo night sky with two layers of pixel mountains. */
export function bakeBackground(): HTMLCanvasElement {
  const c = newCanvas(W, H);
  const g = c.getContext("2d");
  if (!g) return c;
  const anchors: [number, number, number][] = [
    [7, 12, 24],
    [11, 21, 40],
    [15, 30, 56],
    [20, 42, 74],
  ];
  const horizon = 176;
  for (let y = 0; y < horizon + 40; y++) {
    const f = Math.min(1, y / horizon) * (anchors.length - 1);
    const i0 = Math.min(anchors.length - 2, Math.floor(f));
    const frac = Math.max(0, Math.min(1, f - i0));
    const a = anchors[i0] ?? [7, 12, 24];
    const b = anchors[i0 + 1] ?? [20, 42, 74];
    for (let x = 0; x < W; x++) {
      const d = ((BAYER[y & 3]?.[x & 3] ?? 0) + 0.5) / 16;
      const pick = frac > d ? b : a;
      g.fillStyle = `rgb(${pick[0]},${pick[1]},${pick[2]})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  for (let x = 0; x < W; x++) {
    const ridge = Math.round(186 + 9 * Math.sin(x * 0.09 + 0.7) + 5 * Math.sin(x * 0.23 + 1.9) + 3 * Math.sin(x * 0.51));
    for (let y = ridge; y < H; y++) {
      g.fillStyle = y === ridge ? "#1d3158" : y < ridge + 12 ? "#0f1c35" : "#0c1629";
      g.fillRect(x, y, 1, 1);
    }
  }
  for (let x = 0; x < W; x++) {
    const ridge = Math.round(207 + 8 * Math.sin(x * 0.07 + 3.1) + 4 * Math.sin(x * 0.19 + 0.4));
    for (let y = ridge; y < H; y++) {
      g.fillStyle = y === ridge ? "#182a52" : "#091226";
      g.fillRect(x, y, 1, 1);
    }
  }
  g.fillStyle = "#233963";
  g.fillRect(4, 27, W - 8, 1);
  return c;
}

/** Bake the complete sprite set (requires a real 2D canvas, i.e. a browser). */
export function createPixelArt(): PixelArt {
  const brick = BRICK_PALETTE.map((c) =>
    bake(T_BRICK, { L: shade(c, 0.5), M: c, D: shade(c, -0.32), S: shade(c, -0.6) }),
  );
  const hard = bake(T_HARD, { L: "#f2f6fc", M: "#b9c4d6", D: "#7c879c", S: "#3a4358", W: "#ffffff" });
  return {
    brick,
    hard,
    damaged: bakeDamaged(hard),
    steel: bakeSteel(),
    ball: bake(T_BALL, { W: "#ffffff", L: "#d7e0ee", M: "#8fa0bb" }),
    paddle: bakePaddle(30),
    paddleWide: bakePaddle(46),
    capsuleW: bakeCapsule({ W: "#ffffff", L: "#a8f6ff", M: "#4de2f5", D: "#1f9fb5", S: "#07303c" }, ICON_WIDE),
    capsuleM: bakeCapsule({ W: "#ffffff", L: "#e6d9ff", M: "#b38cff", D: "#6d4bd1", S: "#251757" }, ICON_MULTI),
    heartFull: bake(T_HEART, { R: "#ff5d5d", L: "#ffb3b3", D: "#b33a3a" }),
    heartEmpty: bake(T_HEART, { R: "#3b3558", L: "#4a436c", D: "#2a2640" }),
    plus: bake(T_PLUS, { W: "#dbe7ff" }),
    spark: bake(T_SPARK, { W: "#eef4ff", L: "#ffffff" }),
    moon: bakeMoon(),
    background: bakeBackground(),
  };
}
