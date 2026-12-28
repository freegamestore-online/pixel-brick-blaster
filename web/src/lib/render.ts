import { STARS, type PixelArt } from "./art";
import { H, PADDLE_Y, W, WIDE_PW, type GameEngine } from "./engine";
import { drawText } from "./render-helpers";

export interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  colour: string;
  size: number;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  colour: string;
}

export interface IntroBanner {
  title: string;
  subtitle: string;
  life: number;
  maxLife: number;
}

/** Visual-only effects owned by the presenter; the engine stays pure. */
export interface RenderFx {
  crumbs: Crumb[];
  popups: Popup[];
  paddleFlash: number;
  shake: number;
  intro: IntroBanner | null;
}

export function createFx(): RenderFx {
  return { crumbs: [], popups: [], paddleFlash: 0, shake: 0, intro: null };
}

export function stepFx(fx: RenderFx, dt: number): void {
  fx.paddleFlash = Math.max(0, fx.paddleFlash - dt * 5);
  fx.shake = Math.max(0, fx.shake - dt *9);
  for (let i = fx.crumbs.length - 1; i >= 0; i--) {
    const p = fx.crumbs[i];
    if (!p) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 80 * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > H + 6) fx.crumbs.splice(i, 1);
  }
  for (let i = fx.popups.length - 1; i >= 0; i--) {
    const p = fx.popups[i];
    if (!p) continue;
    p.y -= 16 * dt;
    p.life -= dt;
    if (p.life <= 0) fx.popups.splice(i, 1);
  }
  if (fx.intro) {
    fx.intro.life -= dt;
    if (fx.intro.life <= 0) fx.intro = null;
  }
}

export function pushPopup(fx: RenderFx, x: number, y: number, text: string, colour: string): void {
  fx.popups.push({ x, y, text, life: 0.65, maxLife: 0.65, colour });
  if (fx.popups.length > 14) fx.popups.shift();
}

export function pushCrumbs(fx: RenderFx, x: number, y: number, count: number, colour: string): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 14 + Math.random() * 46;
    fx.crumbs.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 12,
      life: 0.28 + Math.random() * 0.3,
      maxLife: 0.58,
      colour: Math.random() < 0.28 ? "#ffffff" : colour,
      size: Math.random() < 0.35 ? 2 : 1,
    });
  }
  if (fx.crumbs.length > 160) fx.crumbs.splice(0, fx.crumbs.length - 160);
}

function padNum(n: number, len: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(len, "0");
}

/** Colours shared between the renderer and the presenter's effect particles. */
export const FX_COLOURS = {
  backdrop: "#050a14",
  paddle: "#4de2f5",
  ice: "#dfe8f7",
  gold: "#ffd166",
  violet: "#b38cff",
  popup: "#eef4ff",
} as const;

/**
 * Draw one frame of the game into the 160×240 logical canvas: dithered night
 * sky, twinkling stars, pixel moon, bricks, capsules, paddle, crumbs, balls,
 * HUD and banners.
 */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  art: PixelArt,
  engine: GameEngine,
  fx: RenderFx,
  time: number,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(art.background, 0, 0);

  // Moon + twinkling pixel stars
  ctx.drawImage(art.moon, 126, 140);
  for (const s of STARS) {
    const v = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
    if (v > 0.95 && s.big) {
      ctx.globalAlpha = 1;
      ctx.drawImage(art.spark, s.x - 2, s.y - 2);
    } else if (v > 0.82 && s.big) {
      ctx.globalAlpha = 0.95;
      ctx.drawImage(art.plus, s.x - 1, s.y - 1);
    } else {
      ctx.globalAlpha = 0.28 + 0.5 * v;
      ctx.fillStyle = "#cfe0ff";
      ctx.fillRect(s.x, s.y, 1, 1);
    }
  }
  ctx.globalAlpha = 1;

  if (fx.shake > 0.05) {
    ctx.translate(Math.round((Math.random() - 0.5) * fx.shake * 2), Math.round((Math.random() - 0.5) * fx.shake * 2));
  }

  // Bricks
  for (const br of engine.bricks) {
    if (!br.alive) continue;
    let sprite: HTMLCanvasElement;
    if (br.solid) sprite = art.steel;
    else if (br.maxHp >= 2) sprite = br.hp >= 2 ? art.hard : art.damaged;
    else sprite = art.brick[br.colourIndex % art.brick.length] ?? art.brick[0] ?? art.hard;
    ctx.drawImage(sprite, br.x, br.y);
  }

  // Falling capsules
  for (const d of engine.drops) {
    ctx.drawImage(d.type === "W" ? art.capsuleW : art.capsuleM, Math.round(d.x), Math.round(d.y));
  }

  // Paddle
  const pSprite = engine.paddleW === WIDE_PW ? art.paddleWide : art.paddle;
  const px = Math.round(engine.paddleX - engine.paddleW / 2);
  ctx.drawImage(pSprite, px, PADDLE_Y);
  if (fx.paddleFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(fx.paddleFlash * 0.55).toFixed(2)})`;
    ctx.fillRect(px + 1, PADDLE_Y, engine.paddleW - 2, 7);
  }

  // Pixel crumbs
  for (const p of fx.crumbs) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife + 0.15));
    ctx.fillStyle = p.colour;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Balls + after-image trail
  for (const b of engine.balls) {
    const n = b.trail.length;
    for (let i = 0; i < n; i++) {
      const p = b.trail[i];
      if (!p) continue;
      ctx.fillStyle = `rgba(255,255,255,${(((i + 1) / Math.max(1, n)) * 0.42).toFixed(2)})`;
      ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y) + 1, 2, 2);
    }
    ctx.drawImage(art.ball, Math.round(b.x) - 1, Math.round(b.y) - 1);
  }

  // Floating score pops
  for (const p of fx.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
    drawText(ctx, p.text, p.x, p.y, "#0b1020", 1, "center");
    drawText(ctx, p.text, p.x - 0.5, p.y - 0.5, p.colour, 1, "center");
  }
  ctx.globalAlpha = 1;

  // HUD
  drawText(ctx, `SCORE ${padNum(engine.score, 6)}`, 4, 4, "#fff8e7", 1);
  drawText(ctx, `BLAST X${Math.max(1, engine.chain)}`, 4, 12, engine.chain >= 2 ? "#ffd166" : "#7f8aa6", 1);
  drawText(ctx, `LV ${padNum(engine.levelNumber, 2)}`, 4, 19, "#7f8aa6", 1);
  for (let i = 0; i < 3; i++) {
    ctx.drawImage(i < engine.lives ? art.heartFull : art.heartEmpty, W - 4 - (3 - i) * 9, 4);
  }

  // Launch hint
  if (engine.phase === "ready" && Math.floor(time * 2.2) % 2 === 0) {
    drawText(ctx, "CLICK / SPACE TO LAUNCH", W / 2, 172, "#e8e3d3", 1, "center");
  }

  // Level intro banner
  if (fx.intro) {
    const a = Math.min(1, fx.intro.life / (fx.intro.maxLife * 0.4));
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgba(7,12,24,0.72)";
    ctx.fillRect(0, 134, W, 42);
    drawText(ctx, fx.intro.title, W / 2, 141, "#ffd166", 2, "center");
    drawText(ctx, fx.intro.subtitle, W / 2, 164, "#e8e3d3", 1, "center");
    ctx.globalAlpha = 1;
  }

  // Banners
  if (engine.phase === "cleared") {
    ctx.fillStyle = "rgba(7,12,24,0.74)";
    ctx.fillRect(0, 132, W, 50);
    drawText(ctx, "LEVEL CLEAR!", W / 2, 140, "#ffd166", 2, "center");
    drawText(ctx, `BONUS +${engine.lastBonus}`, W / 2, 162, "#e8e3d3", 1, "center");
  }
  if (engine.phase === "gameover") {
    ctx.fillStyle = "rgba(7,12,24,0.76)";
    ctx.fillRect(0, 132, W, 50);
    drawText(ctx, "GAME OVER", W / 2, 140, "#ff5d5d", 2, "center");
    drawText(ctx, `FINAL ${padNum(engine.score, 6)}`, W / 2, 162, "#e8e3d3", 1, "center");
  }
  if (engine.phase === "won") {
    ctx.fillStyle = "rgba(7,12,24,0.76)";
    ctx.fillRect(0, 122, W, 62);
    drawText(ctx, "ALL CLEAR!", W / 2, 132, "#ffd166", 2, "center");
    drawText(ctx, "EVERY WALL BLASTED", W / 2, 154, "#e8e3d3", 1, "center");
    drawText(ctx, `SCORE ${padNum(engine.score, 6)}`, W / 2, 166, "#9be564", 1, "center");
  }

  ctx.restore();
}
