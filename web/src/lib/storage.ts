import type { GameResult } from "./engine";
import { LEVEL_COUNT } from "./levels";

/**
 * Local saves for Pixel Brick Blaster: the player's best score, furthest
 * level, longest Blast chain and number of full clears. Everything stays in
 * this browser's localStorage — no accounts, no network, no server.
 *
 * Reads are defensive: corrupt or hand-edited values are ignored or clamped
 * instead of turning into NaN scores or impossible levels.
 */
export const STORAGE_PREFIX = "pixel-brick-blaster:v1:";
const BEST_KEY = `${STORAGE_PREFIX}best`;

export interface BestRecord {
  bestScore: number;
  /** Furthest level reached (1-based, clamped to 1..LEVEL_COUNT). */
  bestLevel: number;
  /** Longest single Blast chain (1..9). */
  maxChain: number;
  /** Number of times all levels were cleared. */
  wins: number;
}

export const EMPTY_BEST: BestRecord = { bestScore: 0, bestLevel: 0, maxChain: 0, wins: 0 };

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be full or blocked (private mode); the game still plays.
  }
}

function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Validate a stored record; returns null when it is not usable at all. */
export function sanitizeBest(raw: unknown): BestRecord | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.bestScore !== "number" || !Number.isFinite(r.bestScore)) return null;
  return {
    bestScore: clampInt(r.bestScore, 0, 10_000_000),
    bestLevel: clampInt(r.bestLevel, 0, LEVEL_COUNT),
    maxChain: clampInt(r.maxChain, 0, 9),
    wins: clampInt(r.wins, 0, 1_000_000),
  };
}

export function loadBest(): BestRecord {
  const raw = readRaw(BEST_KEY);
  if (!raw) return { ...EMPTY_BEST };
  try {
    return sanitizeBest(JSON.parse(raw)) ?? { ...EMPTY_BEST };
  } catch {
    return { ...EMPTY_BEST };
  }
}

/**
 * Fold a finished run into the saved best record.
 * `isNewBest` means the score improved; `isNewLevel` means the furthest level improved.
 */
export function saveResult(
  previous: BestRecord,
  result: GameResult,
): { best: BestRecord; isNewBest: boolean; isNewLevel: boolean } {
  const prev = sanitizeBest(previous) ?? { ...EMPTY_BEST };
  const score = clampInt(result.score, 0, 10_000_000);
  const level = clampInt(result.level, 0, LEVEL_COUNT);
  const chain = clampInt(result.maxChain, 0, 9);
  const next: BestRecord = {
    bestScore: Math.max(prev.bestScore, score),
    bestLevel: Math.max(prev.bestLevel, level),
    maxChain: Math.max(prev.maxChain, chain),
    wins: prev.wins + (result.won ? 1 : 0),
  };
  writeRaw(BEST_KEY, JSON.stringify(next));
  return {
    best: next,
    isNewBest: score > prev.bestScore,
    isNewLevel: level > prev.bestLevel,
  };
}
