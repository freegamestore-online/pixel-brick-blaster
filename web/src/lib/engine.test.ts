import { describe, expect, it } from "vitest";
import {
  BALL,
  BASE_PW,
  BH,
  CLEAR_BANNER_SECONDS,
  GameEngine,
  H,
  HUD_TOP,
  LEFT,
  PADDLE_Y,
  START_LIVES,
  TOP,
  W,
  WIDE_PW,
  WIDE_SECONDS,
  type GameEvent,
} from "./engine";
import type { LevelDef } from "./levels";

const noDrops = () => 0.99; // rng that never triggers capsule drops

function testLevel(rows: string[], speed = 100): LevelDef {
  return { name: "Test Wall", speed, shift: 0, rows };
}

function sendBall(e: GameEngine, x: number, y: number, vx: number, vy: number): void {
  e.balls = [{ x, y, vx, vy, stuck: false, trail: [] }];
}

function advance(e: GameEngine, seconds: number): GameEvent[] {
  const out: GameEvent[] = [];
  const steps = Math.ceil(seconds / 0.05);
  for (let i = 0; i < steps; i++) out.push(...e.tick(0.05));
  return out;
}

/** Put a ball just below brick (row, col) moving straight up at `speed`. */
function aimAtBrick(e: GameEngine, row: number, col: number, speed = 100): void {
  const cx = LEFT + col * 18 + 8;
  sendBall(e, cx - BALL / 2, TOP + row * 10 + BH + 2, 0, -speed);
}

describe("GameEngine", () => {
  it("starts ready on level 1 with a stuck ball and three lives", () => {
    const e = new GameEngine();
    expect(e.phase).toBe("ready");
    expect(e.lives).toBe(START_LIVES);
    expect(e.levelNumber).toBe(1);
    expect(e.balls).toHaveLength(1);
    expect(e.balls[0]?.stuck).toBe(true);
    expect(e.bricks.length).toBeGreaterThan(0);
    expect(e.result()).toMatchObject({ won: false, level: 1, score: 0 });
  });

  it("launches upward at the level speed, only once", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });
    expect(e.launch(0)).toEqual([{ type: "launch" }]);
    expect(e.phase).toBe("playing");
    const b = e.balls[0];
    expect(b?.stuck).toBe(false);
    expect(b?.vx).toBeCloseTo(0, 6);
    expect(b?.vy).toBeCloseTo(-100, 6);
    expect(e.launch(0)).toEqual([]);
  });

  it("bounces off the side walls and the ceiling", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });
    e.launch(0);

    // Side wall: heading right near the right edge.
    sendBall(e, W - 1 - BALL - 0.3, 180, 80, 0);
    e.tick(0.05);
    const b1 = e.balls[0];
    expect(b1?.vx).toBeLessThan(0);
    expect(b1?.x).toBeLessThanOrEqual(W - 1 - BALL + 1e-9);

    // Ceiling: heading up just under the HUD.
    sendBall(e, 80, HUD_TOP + 1, 0, -80);
    e.tick(0.05);
    const b2 = e.balls[0];
    expect(b2?.vy).toBeGreaterThan(0);
    expect(b2?.y).toBeGreaterThanOrEqual(HUD_TOP - 1e-9);
  });

  it("bounces off the paddle: angle follows the hit position, chain resets, speed grows", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });
    e.launch(0);
    e.chain = 4;
    // Hit 6px to the right of centre (paddle half-width 15 → rel 0.4).
    sendBall(e, W / 2 - BALL / 2 + 6, PADDLE_Y - BALL - 1, 0, 100);
    const events = e.tick(0.05);
    const hit = events.find((ev) => ev.type === "paddle-hit");
    expect(hit).toBeTruthy();
    if (hit && hit.type === "paddle-hit") expect(hit.rel).toBeCloseTo(0.4, 5);

    const b = e.balls[0];
    expect(e.chain).toBe(0);
    expect(b?.vy).toBeLessThan(0);
    expect(b?.vx).toBeGreaterThan(0);
    expect(Math.hypot(b?.vx ?? 0, b?.vy ?? 0)).toBeCloseTo(101.6, 3);
  });

  it("scores 10 × chain for destroyed bricks and grows the chain without touching the paddle", () => {
    const e = new GameEngine({ levels: [testLevel(["##......"], 100)], rng: noDrops });
    e.launch(0);

    aimAtBrick(e, 0, 0, 100);
    let events = e.tick(0.05);
    let hit = events.find((ev) => ev.type === "brick-hit");
    expect(hit).toMatchObject({ destroyed: true, points: 10, chain: 1, row: 0 });
    expect(e.chain).toBe(1);
    expect(e.score).toBe(10);

    aimAtBrick(e, 0, 1, 100);
    events = e.tick(0.05);
    hit = events.find((ev) => ev.type === "brick-hit");
    expect(hit).toMatchObject({ destroyed: true, points: 20, chain: 2 });
    expect(events.some((ev) => ev.type === "level-clear")).toBe(true);
    expect(e.maxChain).toBe(2);
    expect(e.chain).toBe(0); // the chain resets once the wall is cleared
    expect(e.score).toBe(10 + 20 + 300); // plus the clear bonus (150 + 3 lives × 50)
    expect(e.bricksBroken).toBe(2);
  });

  it("hard bricks take two hits: 5 × chain on the first, 20 × chain on the second", () => {
    const e = new GameEngine({ levels: [testLevel(["@......."], 100)], rng: noDrops });
    e.launch(0);

    aimAtBrick(e, 0, 0, 100);
    let events = e.tick(0.05);
    let hit = events.find((ev) => ev.type === "brick-hit");
    expect(hit).toMatchObject({ destroyed: false, points: 5, chain: 1 });
    expect(e.bricks[0]?.hp).toBe(1);
    expect(e.bricks[0]?.alive).toBe(true);
    expect(e.chain).toBe(1);
    expect(e.score).toBe(5);

    aimAtBrick(e, 0, 0, 100);
    events = e.tick(0.05);
    hit = events.find((ev) => ev.type === "brick-hit");
    expect(hit).toMatchObject({ destroyed: true, points: 40, chain: 2 });
    expect(e.bricks[0]?.alive).toBe(false);
    expect(e.maxChain).toBe(2);
    expect(e.score).toBe(5 + 40 + 300); // plus the clear bonus for the single-brick wall
  });

  it("steel bricks never break and leave the chain untouched", () => {
    const e = new GameEngine({ levels: [testLevel(["X#......"], 100)], rng: noDrops });
    e.launch(0);

    aimAtBrick(e, 0, 0, 100);
    let events = e.tick(0.05);
    expect(events.some((ev) => ev.type === "steel-hit")).toBe(true);
    const steel = e.bricks.find((b) => b.solid);
    expect(steel?.alive).toBe(true);
    expect(e.chain).toBe(0);
    expect(e.score).toBe(0);

    aimAtBrick(e, 0, 1, 100);
    events = e.tick(0.05);
    const hit = events.find((ev) => ev.type === "brick-hit");
    expect(hit).toMatchObject({ destroyed: true, points: 10, chain: 1 });
  });

  it("a destroyed brick can drop a capsule; W widens the paddle for 12 seconds", () => {
    const e = new GameEngine({ levels: [testLevel(["##......"], 100)], rng: () => 0 }); // always drops a "W"
    e.launch(0);
    aimAtBrick(e, 0, 0, 100);
    let events = e.tick(0.05);
    const spawn = events.find((ev) => ev.type === "drop-spawn");
    expect(spawn).toMatchObject({ dropType: "W" });
    expect(e.drops).toHaveLength(1);

    // Keep the ball hovering safely while the drop is caught.
    sendBall(e, 80, 150, 0.001, -0.001);
    e.drops = [{ x: e.paddleX - 6.5, y: PADDLE_Y - 5, type: "W" }];
    events = e.tick(0.05);
    expect(events.some((ev) => ev.type === "capsule" && ev.dropType === "W")).toBe(true);
    expect(e.paddleW).toBe(WIDE_PW);
    expect(e.wideTimer).toBeCloseTo(WIDE_SECONDS, 5);

    // The paddle stays clamped on screen while wide.
    e.setPointerX(0);
    advance(e, 0.5);
    expect(e.paddleX).toBeGreaterThanOrEqual(WIDE_PW / 2 - 1e-9);

    // After 12 seconds the paddle shrinks back.
    advance(e, 12);
    expect(e.wideTimer).toBe(0);
    expect(e.paddleW).toBe(BASE_PW);
    expect(e.paddleX).toBeGreaterThanOrEqual(BASE_PW / 2 - 1e-9);
    expect(e.phase).toBe("playing");
  });

  it("the M capsule adds two extra balls", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });
    e.launch(0);
    sendBall(e, 40, 150, 60, -80);
    e.drops = [{ x: e.paddleX - 6.5, y: PADDLE_Y - 5, type: "M" }];
    const events = e.tick(0.05);
    expect(events.some((ev) => ev.type === "capsule" && ev.dropType === "M")).toBe(true);
    expect(e.balls).toHaveLength(3);
    const speeds = e.balls.map((b) => Math.hypot(b.vx, b.vy));
    for (const s of speeds) expect(s).toBeCloseTo(100, 3);
    expect(e.balls.every((b) => !b.stuck)).toBe(true);
  });

  it("losing every ball costs a life and respawns the ball; three losses end the game", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });

    for (let life = START_LIVES - 1; life >= 1; life--) {
      if (e.phase === "ready") e.launch(0);
      sendBall(e, 20, H + 3, 0, 120);
      const events = e.tick(0.05);
      expect(events).toContainEqual({ type: "ball-lost", livesLeft: life });
      expect(e.lives).toBe(life);
      expect(e.phase).toBe("ready");
      expect(e.balls[0]?.stuck).toBe(true);
      expect(e.chain).toBe(0);
    }

    e.launch(0);
    sendBall(e, 20, H + 3, 0, 120);
    const finalEvents = e.tick(0.05);
    expect(finalEvents.some((ev) => ev.type === "game-over")).toBe(true);
    expect(e.lives).toBe(0);
    expect(e.phase).toBe("gameover");
    expect(e.bricks.length).toBeGreaterThan(0);
    // Frozen once the game is over.
    expect(e.tick(0.05)).toEqual([]);
    expect(e.launch(0)).toEqual([]);
    const result = e.result();
    expect(result.won).toBe(false);
    expect(result.lives).toBe(0);
    expect(result.level).toBe(1);
  });

  it("clearing a wall pays a bonus, advances to the next wall, and clearing the last wall wins", () => {
    const levels = [testLevel(["#......."], 100), testLevel(["##......"], 120)];
    const e = new GameEngine({ levels, rng: noDrops });
    e.launch(0);
    aimAtBrick(e, 0, 0, 100);
    let events = e.tick(0.05);
    expect(events.map((ev) => ev.type)).toEqual(["brick-hit", "level-clear"]);
    const clear = events[1];
    expect(clear).toMatchObject({ type: "level-clear", level: 1, levelName: "Test Wall", bonus: 300, final: false });
    expect(e.phase).toBe("cleared");
    expect(e.lastBonus).toBe(300);
    expect(e.score).toBe(10 + 300);
    expect(e.chain).toBe(0);
    expect(e.clearTimer).toBeCloseTo(CLEAR_BANNER_SECONDS, 5);

    // Banner time: nothing moves until the timer elapses.
    expect(advance(e, 0.5)).toEqual([]);
    expect(e.phase).toBe("cleared");
    events = advance(e, 1.2);
    expect(events[0]).toMatchObject({ type: "level-start", level: 2 });
    expect(e.levelNumber).toBe(2);
    expect(e.phase).toBe("ready");
    expect(e.bricks.filter((b) => b.alive)).toHaveLength(2);
    expect(e.balls[0]?.stuck).toBe(true);
    expect(e.balls[0]?.vy).toBe(0);

    // Clear the final wall.
    e.launch(0);
    aimAtBrick(e, 0, 0, 120);
    events = e.tick(0.05);
    expect(events.some((ev) => ev.type === "brick-hit")).toBe(true);
    aimAtBrick(e, 0, 1, 120);
    events = e.tick(0.05);
    const finalClear = events.find((ev) => ev.type === "level-clear");
    expect(finalClear).toMatchObject({ level: 2, final: true, bonus: 300 });
    expect(e.phase).toBe("cleared");

    events = advance(e, 1.7);
    expect(events[0]).toMatchObject({ type: "won", score: e.score });
    expect(e.phase).toBe("won");
    expect(e.tick(0.05)).toEqual([]);
    const result = e.result();
    expect(result.won).toBe(true);
    expect(result.level).toBe(2);
    expect(result.lives).toBe(3);
    expect(result.maxChain).toBe(2);
    expect(result.bricksBroken).toBe(3);
  });

  it("glides the paddle toward the pointer and clamps it to the board", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });
    e.setPointerX(-50);
    advance(e, 1);
    expect(e.paddleX).toBeCloseTo(BASE_PW / 2, 3);

    e.nudge(1000);
    advance(e, 1);
    expect(e.paddleX).toBeCloseTo(W - BASE_PW / 2, 3);

    e.setPointerX(W / 2);
    advance(e, 1);
    expect(e.paddleX).toBeCloseTo(W / 2, 1);
  });

  it("keeps a single stuck ball riding the paddle in the ready phase", () => {
    const e = new GameEngine({ levels: [testLevel(["#......."], 100)], rng: noDrops });
    e.setPointerX(40);
    advance(e, 0.5);
    const b = e.balls[0];
    expect(b?.stuck).toBe(true);
    expect(b?.x).toBeCloseTo(e.paddleX - BALL / 2, 5);
    expect(b?.y).toBe(PADDLE_Y - BALL);
    expect(e.phase).toBe("ready");
  });
});
