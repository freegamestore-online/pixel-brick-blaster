import { LEVELS, LEVEL_COLS, type LevelDef } from "./levels";

/**
 * Pure, DOM-free rules engine for Pixel Brick Blaster. The React layer feeds
 * it pointer/keyboard intent and frame deltas; it returns an event list the
 * presenter turns into pixels, particles and chiptune bleeps. Everything here
 * is deterministic given a seed (`options.rng`) and unit-tested.
 */

export const W = 160;
export const H = 240;

export const COLS = LEVEL_COLS;
export const BW = 16;
export const BH = 8;
export const GAP = 2;
export const LEFT = 9;
export const TOP = 34;

export const PADDLE_Y = 214;
export const PADDLE_H = 8;
export const BASE_PW = 30;
export const WIDE_PW = 46;
export const WIDE_SECONDS = 12;
export const PADDLE_SPEED = 300;

export const BALL = 4;
export const HUD_TOP = 26;
export const START_LIVES = 3;
export const CHAIN_MAX = 9;
export const SPEED_GAIN = 38;
export const CLEAR_BANNER_SECONDS = 1.6;

export const DROP_W = 13;
export const DROP_H = 9;
export const DROP_SPEED = 36;
export const DROP_CHANCE = 0.16;
export const MAX_BALLS = 6;
export const PALETTE_SIZE = 5;

export type Phase = "ready" | "playing" | "cleared" | "gameover" | "won";
export type DropType = "W" | "M";

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
  trail: { x: number; y: number }[];
}

export interface Brick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  /** Unbreakable steel brick: the ball bounces off it and it never clears. */
  solid: boolean;
  alive: boolean;
  colourIndex: number;
}

export interface Drop {
  x: number;
  y: number;
  type: DropType;
}

export type GameEvent =
  | { type: "launch" }
  | { type: "paddle-hit"; rel: number; x: number }
  | {
      type: "brick-hit";
      x: number;
      y: number;
      row: number;
      colourIndex: number;
      destroyed: boolean;
      points: number;
      chain: number;
    }
  | { type: "steel-hit"; x: number; y: number }
  | { type: "drop-spawn"; x: number; y: number; dropType: DropType }
  | { type: "capsule"; dropType: DropType; x: number; y: number }
  | { type: "ball-lost"; livesLeft: number }
  | { type: "level-clear"; level: number; levelName: string; bonus: number; final: boolean }
  | { type: "level-start"; level: number; levelName: string }
  | { type: "game-over"; score: number }
  | { type: "won"; score: number };

export interface GameResult {
  won: boolean;
  score: number;
  /** 1-based level reached (or cleared, when won). */
  level: number;
  levelName: string;
  lives: number;
  maxChain: number;
  bricksBroken: number;
}

export interface EngineOptions {
  levels?: readonly LevelDef[];
  rng?: () => number;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export class GameEngine {
  readonly levels: readonly LevelDef[];
  private readonly rng: () => number;
  private currentLevel: LevelDef;

  phase: Phase = "ready";
  levelIndex = 0;
  score = 0;
  lives = START_LIVES;
  chain = 0;
  maxChain = 0;
  bricksBroken = 0;
  /** Bonus awarded for the most recent cleared wall (shown in the banner). */
  lastBonus = 0;
  bricks: Brick[] = [];
  balls: Ball[] = [];
  drops: Drop[] = [];
  paddleX = W / 2;
  paddleW = BASE_PW;
  wideTimer = 0;
  clearTimer = 0;
  private paddleTarget: number | null = null;
  private nextBrickId = 1;

  constructor(options: EngineOptions = {}) {
    this.levels = options.levels && options.levels.length > 0 ? options.levels : LEVELS;
    this.rng = options.rng ?? Math.random;
    this.currentLevel = this.levels[0] ?? { name: "Wall", speed: 92, shift: 0, rows: [] };
    this.setupLevel();
  }

  get level(): LevelDef {
    return this.currentLevel;
  }

  /** 1-based level number for display. */
  get levelNumber(): number {
    return this.levelIndex + 1;
  }

  private setupLevel(): void {
    const def = this.currentLevel;
    this.bricks = [];
    for (let r = 0; r < def.rows.length; r++) {
      const row = def.rows[r] ?? "";
      for (let c = 0; c < COLS; c++) {
        const ch = row[c] ?? ".";
        if (ch === ".") continue;
        const solid = ch === "X";
        const maxHp = ch === "@" ? 2 : 1;
        this.bricks.push({
          id: this.nextBrickId++,
          row: r,
          col: c,
          x: LEFT + c * (BW + GAP),
          y: TOP + r * (BH + GAP),
          w: BW,
          h: BH,
          hp: maxHp,
          maxHp,
          solid,
          alive: true,
          colourIndex: (r + def.shift) % PALETTE_SIZE,
        });
      }
    }
    this.drops = [];
    this.chain = 0;
    this.paddleW = BASE_PW;
    this.wideTimer = 0;
    this.paddleX = W / 2;
    this.paddleTarget = null;
    this.resetBalls(true);
    this.phase = "ready";
  }

  private resetBalls(stuck: boolean): void {
    this.balls = [{ x: this.paddleX - BALL / 2, y: PADDLE_Y - BALL, vx: 0, vy: 0, stuck, trail: [] }];
  }

  /** Point the paddle at a logical x coordinate (pointer / touch). */
  setPointerX(x: number): void {
    this.paddleTarget = clamp(x, this.paddleW / 2, W - this.paddleW / 2);
  }

  /** Step the paddle target left/right (keyboard). */
  nudge(dx: number): void {
    const base = this.paddleTarget ?? this.paddleX;
    this.paddleTarget = clamp(base + dx, this.paddleW / 2, W - this.paddleW / 2);
  }

  /** Launch the ball(s) from the paddle. Only does anything in the "ready" phase. */
  launch(angle?: number): GameEvent[] {
    if (this.phase !== "ready") return [];
    const ang = angle !== undefined ? angle : (this.rng() - 0.5) * 0.5;
    const speed = this.currentLevel.speed;
    for (const b of this.balls) {
      if (!b.stuck) continue;
      b.stuck = false;
      b.vx = Math.sin(ang) * speed;
      b.vy = -Math.cos(ang) * speed;
    }
    this.phase = "playing";
    return [{ type: "launch" }];
  }

  /** Advance the whole game by `dt` seconds (clamped to 50 ms for safety). */
  tick(dt: number): GameEvent[] {
    const events: GameEvent[] = [];
    const step = Math.min(Math.max(dt, 0), 0.05);
    if (step <= 0) return events;

    if (this.phase === "cleared") {
      this.clearTimer -= step;
      if (this.clearTimer <= 0) {
        if (this.levelIndex >= this.levels.length - 1) {
          this.phase = "won";
          events.push({ type: "won", score: this.score });
        } else {
          this.levelIndex += 1;
          this.currentLevel = this.levels[this.levelIndex] ?? this.currentLevel;
          this.setupLevel();
          events.push({ type: "level-start", level: this.levelNumber, levelName: this.currentLevel.name });
        }
      }
      return events;
    }
    if (this.phase === "gameover" || this.phase === "won") return events;

    // Wide paddle timer
    if (this.wideTimer > 0) {
      this.wideTimer -= step;
      if (this.wideTimer <= 0) {
        this.wideTimer = 0;
        const centre = this.paddleX;
        this.paddleW = BASE_PW;
        this.paddleX = clamp(centre, BASE_PW / 2, W - BASE_PW / 2);
        if (this.paddleTarget !== null) {
          this.paddleTarget = clamp(this.paddleTarget, BASE_PW / 2, W - BASE_PW / 2);
        }
      }
    }

    // Paddle glides toward its target
    if (this.paddleTarget !== null) {
      const maxStep = PADDLE_SPEED * step;
      const diff = this.paddleTarget - this.paddleX;
      this.paddleX += clamp(diff, -maxStep, maxStep);
      this.paddleX = clamp(this.paddleX, this.paddleW / 2, W - this.paddleW / 2);
    }

    // Stuck balls ride the paddle
    for (const b of this.balls) {
      if (b.stuck) {
        b.x = this.paddleX - BALL / 2;
        b.y = PADDLE_Y - BALL;
      }
    }
    if (this.phase !== "playing") return events;

    // Falling capsules
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (!d) continue;
      d.y += DROP_SPEED * step;
      const caught =
        d.y + DROP_H >= PADDLE_Y &&
        d.y <= PADDLE_Y + PADDLE_H &&
        d.x + DROP_W >= this.paddleX - this.paddleW / 2 &&
        d.x <= this.paddleX + this.paddleW / 2;
      if (caught) {
        this.drops.splice(i, 1);
        events.push(...this.applyCapsule(d.type, d.x + DROP_W / 2, d.y));
        continue;
      }
      if (d.y > H + 4) this.drops.splice(i, 1);
    }

    // Balls
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (!b || b.stuck) continue;
      this.stepBall(b, step, events);
      if (b.y > H + 6) {
        this.balls.splice(i, 1);
      } else {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 5) b.trail.shift();
      }
    }

    // All balls gone: lose a life (or end the game)
    if (this.balls.length === 0 && this.phase === "playing") {
      this.lives -= 1;
      this.chain = 0;
      this.drops = [];
      this.paddleW = BASE_PW;
      this.wideTimer = 0;
      this.paddleX = clamp(this.paddleX, BASE_PW / 2, W - BASE_PW / 2);
      if (this.lives <= 0) {
        this.lives = 0;
        this.phase = "gameover";
        events.push({ type: "game-over", score: this.score });
      } else {
        this.resetBalls(true);
        this.phase = "ready";
        events.push({ type: "ball-lost", livesLeft: this.lives });
      }
      return events;
    }

    // Wall cleared?
    if (this.phase === "playing" && !this.bricks.some((b) => b.alive && !b.solid)) {
      const bonus = 150 + this.lives * 50;
      this.lastBonus = bonus;
      this.score += bonus;
      this.drops = [];
      this.chain = 0;
      this.phase = "cleared";
      this.clearTimer = CLEAR_BANNER_SECONDS;
      const final = this.levelIndex >= this.levels.length - 1;
      events.push({
        type: "level-clear",
        level: this.levelNumber,
        levelName: this.currentLevel.name,
        bonus,
        final,
      });
      return events;
    }

    return events;
  }

  private stepBall(b: Ball, dt: number, events: GameEvent[]): void {
    const speed = Math.hypot(b.vx, b.vy);
    if (speed <= 0) return;
    const steps = Math.max(1, Math.ceil((speed * dt) / 2));
    const h = dt / steps;

    for (let s = 0; s < steps; s++) {
      b.x += b.vx * h;
      b.y += b.vy * h;
      if (b.x < 1) {
        b.x = 1;
        b.vx = Math.abs(b.vx);
      }
      if (b.x > W - 1 - BALL) {
        b.x = W - 1 - BALL;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y < HUD_TOP) {
        b.y = HUD_TOP;
        b.vy = Math.abs(b.vy);
      }

      // Paddle
      if (b.vy > 0 && b.y + BALL >= PADDLE_Y && b.y + BALL <= PADDLE_Y + PADDLE_H + 3) {
        const px = this.paddleX - this.paddleW / 2;
        if (b.x + BALL >= px && b.x <= px + this.paddleW) {
          b.y = PADDLE_Y - BALL;
          const rel = clamp((b.x + BALL / 2 - this.paddleX) / (this.paddleW / 2), -1, 1);
          const newSpeed = Math.min(this.currentLevel.speed + SPEED_GAIN, speed + 1.6);
          const ang = rel * 1.05;
          b.vx = Math.sin(ang) * newSpeed;
          b.vy = -Math.cos(ang) * newSpeed;
          this.chain = 0;
          events.push({ type: "paddle-hit", rel, x: this.paddleX });
        }
      }

      // Bricks
      for (const br of this.bricks) {
        if (!br.alive) continue;
        if (b.x + BALL > br.x && b.x < br.x + br.w && b.y + BALL > br.y && b.y < br.y + br.h) {
          const ox = Math.min(b.x + BALL - br.x, br.x + br.w - b.x);
          const oy = Math.min(b.y + BALL - br.y, br.y + br.h - b.y);
          if (ox < oy) {
            b.vx = -b.vx;
            b.x += b.vx > 0 ? ox : -ox;
          } else {
            b.vy = -b.vy;
            b.y += b.vy > 0 ? oy : -oy;
          }
          const cx = br.x + br.w / 2;
          const cy = br.y + br.h / 2;
          if (br.solid) {
            events.push({ type: "steel-hit", x: cx, y: cy });
            break;
          }
          br.hp -= 1;
          this.chain = Math.min(CHAIN_MAX, this.chain + 1);
          this.maxChain = Math.max(this.maxChain, this.chain);
          if (br.hp <= 0) {
            br.alive = false;
            this.bricksBroken += 1;
            const points = (br.maxHp >= 2 ? 20 : 10) * this.chain;
            this.score += points;
            events.push({
              type: "brick-hit",
              x: cx,
              y: cy,
              row: br.row,
              colourIndex: br.colourIndex,
              destroyed: true,
              points,
              chain: this.chain,
            });
            if (this.rng() < DROP_CHANCE) {
              const dropType: DropType = this.rng() < 0.55 ? "W" : "M";
              const dx = clamp(cx - DROP_W / 2, 2, W - 2 - DROP_W);
              this.drops.push({ x: dx, y: br.y + br.h, type: dropType });
              events.push({ type: "drop-spawn", x: dx + DROP_W / 2, y: br.y + br.h, dropType });
            }
          } else {
            const points = 5 * this.chain;
            this.score += points;
            events.push({
              type: "brick-hit",
              x: cx,
              y: cy,
              row: br.row,
              colourIndex: br.colourIndex,
              destroyed: false,
              points,
              chain: this.chain,
            });
          }
          break;
        }
      }
    }
  }

  private applyCapsule(type: DropType, x: number, y: number): GameEvent[] {
    const events: GameEvent[] = [{ type: "capsule", dropType: type, x, y }];
    if (type === "W") {
      this.paddleX = clamp(this.paddleX, WIDE_PW / 2, W - WIDE_PW / 2);
      if (this.paddleTarget !== null) {
        this.paddleTarget = clamp(this.paddleTarget, WIDE_PW / 2, W - WIDE_PW / 2);
      }
      this.paddleW = WIDE_PW;
      this.wideTimer = WIDE_SECONDS;
    } else {
      this.multiBall();
    }
    return events;
  }

  private multiBall(): void {
    const src = this.balls.find((b) => !b.stuck) ?? this.balls[0];
    if (!src) return;
    const speed = Math.max(40, Math.hypot(src.vx, src.vy) || this.currentLevel.speed);
    const baseAng = src.stuck ? -Math.PI / 2 : Math.atan2(src.vy, src.vx);
    src.stuck = false;
    src.vx = Math.cos(baseAng) * speed;
    src.vy = Math.sin(baseAng) * speed;
    for (const rot of [-0.5, 0.5]) {
      if (this.balls.length >= MAX_BALLS) break;
      const a = baseAng + rot;
      this.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, stuck: false, trail: [] });
    }
    if (this.phase === "ready") this.phase = "playing";
  }

  /** Summary for the result overlay and saved records. */
  result(): GameResult {
    return {
      won: this.phase === "won",
      score: this.score,
      level: this.levelNumber,
      levelName: this.currentLevel.name,
      lives: this.lives,
      maxChain: this.maxChain,
      bricksBroken: this.bricksBroken,
    };
  }
}
