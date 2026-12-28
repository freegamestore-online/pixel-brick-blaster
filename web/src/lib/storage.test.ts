import { beforeEach, describe, expect, it } from "vitest";
import type { GameResult } from "./engine";
import { LEVEL_COUNT } from "./levels";
import { EMPTY_BEST, loadBest, sanitizeBest, saveResult, STORAGE_PREFIX } from "./storage";

function result(over: Partial<GameResult> = {}): GameResult {
  return {
    won: false,
    score: 500,
    level: 3,
    levelName: "Pyramid",
    lives: 0,
    maxChain: 4,
    bricksBroken: 12,
    ...over,
  };
}

describe("best records", () => {
  beforeEach(() => localStorage.clear());

  it("starts empty when nothing or garbage is saved", () => {
    expect(loadBest()).toEqual(EMPTY_BEST);
    localStorage.setItem(`${STORAGE_PREFIX}best`, "{bad json");
    expect(loadBest()).toEqual(EMPTY_BEST);
    localStorage.setItem(`${STORAGE_PREFIX}best`, JSON.stringify([1, 2, 3]));
    expect(loadBest()).toEqual(EMPTY_BEST);
    localStorage.setItem(`${STORAGE_PREFIX}best`, JSON.stringify({ bestScore: "NaN", bestLevel: 3 }));
    expect(loadBest()).toEqual(EMPTY_BEST);
    localStorage.setItem(`${STORAGE_PREFIX}best`, JSON.stringify({ bestScore: Infinity, bestLevel: 3 }));
    expect(loadBest()).toEqual(EMPTY_BEST);
  });

  it("clamps hand-edited records to sane ranges", () => {
    expect(sanitizeBest({ bestScore: 1234.7, bestLevel: 99, maxChain: 42, wins: -5 })).toEqual({
      bestScore: 1235,
      bestLevel: LEVEL_COUNT,
      maxChain: 9,
      wins: 0,
    });
    expect(sanitizeBest(null)).toBeNull();
    expect(sanitizeBest([])).toBeNull();
    expect(sanitizeBest("nope")).toBeNull();
    expect(sanitizeBest({ bestScore: -50, bestLevel: -2 })).toEqual({ bestScore: 0, bestLevel: 0, maxChain: 0, wins: 0 });
  });

  it("keeps the best of each stat and flags improvements", () => {
    let saved = saveResult(EMPTY_BEST, result());
    expect(saved.isNewBest).toBe(true);
    expect(saved.isNewLevel).toBe(true);
    expect(saved.best).toEqual({ bestScore: 500, bestLevel: 3, maxChain: 4, wins: 0 });

    saved = saveResult(saved.best, result({ score: 400, level: 5, maxChain: 7, bricksBroken: 20 }));
    expect(saved.isNewBest).toBe(false);
    expect(saved.isNewLevel).toBe(true);
    expect(saved.best).toEqual({ bestScore: 500, bestLevel: 5, maxChain: 7, wins: 0 });
    expect(loadBest()).toEqual(saved.best);
  });

  it("counts wins only for full clears and ignores junk input", () => {
    const first = saveResult(EMPTY_BEST, result({ won: true, level: LEVEL_COUNT, score: 5000, levelName: "Final Blast" }));
    expect(first.best.wins).toBe(1);
    const second = saveResult(first.best, result({ won: true, level: LEVEL_COUNT, score: 6500 }));
    expect(second.best.wins).toBe(2);
    expect(second.best.bestScore).toBe(6500);
    const loss = saveResult(second.best, result({ won: false, score: 900, level: 4 }));
    expect(loss.best.wins).toBe(2);
    expect(loss.best.bestScore).toBe(6500);
    expect(loss.best.bestLevel).toBe(LEVEL_COUNT);

    const junk = saveResult(first.best, result({ score: Number.NaN, level: 999, maxChain: 99 }));
    expect(junk.best.bestScore).toBe(5000);
    expect(junk.best.bestLevel).toBe(LEVEL_COUNT);
    expect(junk.best.maxChain).toBe(9);
  });
});
