import { describe, expect, it } from "vitest";
import { BH, GAP, PADDLE_Y, TOP } from "./engine";
import { LEVEL_COLS, LEVEL_COUNT, LEVELS } from "./levels";

describe("levels", () => {
  it("has ten uniquely named walls with a rising pace", () => {
    expect(LEVEL_COUNT).toBe(10);
    expect(LEVELS).toHaveLength(10);
    expect(new Set(LEVELS.map((l) => l.name)).size).toBe(10);
    for (let i = 1; i < LEVELS.length; i++) {
      const prev = LEVELS[i - 1];
      const cur = LEVELS[i];
      expect(prev && cur && cur.speed).toBeGreaterThan(prev?.speed ?? 0);
    }
  });

  it("every row is 8 cells of valid symbols and every wall is clearable", () => {
    for (const level of LEVELS) {
      expect(level.rows.length, level.name).toBeGreaterThanOrEqual(4);
      expect(level.rows.length, level.name).toBeLessThanOrEqual(10);
      expect(level.shift).toBeGreaterThanOrEqual(0);
      expect(level.shift).toBeLessThan(5);
      let breakable = 0;
      for (const row of level.rows) {
        expect(row.length, `${level.name}: ${row}`).toBe(LEVEL_COLS);
        for (const ch of row) {
          expect([".", "#", "@", "X"], `${level.name}: ${ch}`).toContain(ch);
          if (ch === "#" || ch === "@") breakable++;
        }
      }
      expect(breakable, level.name).toBeGreaterThan(10);
      // The wall sits well above the paddle, leaving room to bounce.
      const bottom = TOP + (level.rows.length - 1) * (BH + GAP) + BH;
      expect(bottom, level.name).toBeLessThan(PADDLE_Y - 60);
      // No wall is empty in its top row.
      expect(level.rows[0]?.includes("#") || level.rows[0]?.includes("@") || level.rows[0]?.includes("X")).toBe(true);
    }
  });

  it("gets harder: later walls add more 2-hit bricks and steel", () => {
    const count = (ch: string, level: (typeof LEVELS)[number]) =>
      level.rows.join("").split("").filter((c) => c === ch).length;
    const first = LEVELS[0];
    const last = LEVELS[LEVELS.length - 1];
    expect(first && last).toBeTruthy();
    if (!first || !last) return;
    expect(count("@", first)).toBeLessThanOrEqual(8);
    expect(count("@", last)).toBeGreaterThan(count("@", first));
    expect(count("X", last)).toBeGreaterThan(0);
    expect(count("X", first)).toBe(0);
  });
});
