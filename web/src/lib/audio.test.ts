import { afterEach, describe, expect, it } from "vitest";
import { ChiptuneSynth } from "./audio";

const originalAudioContext = window.AudioContext;

afterEach(() => {
  window.AudioContext = originalAudioContext;
});

function playEverything(synth: ChiptuneSynth): void {
  synth.unlock();
  synth.launch();
  synth.paddle(0.5);
  synth.brick(2, 3);
  synth.clank();
  synth.steel();
  synth.capsule();
  synth.lifeLost();
  synth.levelClear();
  synth.gameOver();
  synth.win();
}

describe("ChiptuneSynth", () => {
  it("is muted by default and never touches Web Audio while muted", () => {
    let constructed = 0;
    window.AudioContext = class {
      constructor() {
        constructed += 1;
        throw new Error("AudioContext must not be created while muted");
      }
    } as unknown as typeof AudioContext;

    const synth = new ChiptuneSynth();
    expect(synth.muted).toBe(true);
    expect(() => playEverything(synth)).not.toThrow();
    expect(() => synth.resumeContext()).not.toThrow();
    expect(constructed).toBe(0);
  });

  it("stays safe when the browser has no AudioContext (jsdom)", () => {
    const synth = new ChiptuneSynth();
    synth.setMuted(false);
    expect(() => playEverything(synth)).not.toThrow();
    expect(() => synth.suspend()).not.toThrow();
    expect(() => synth.resumeContext()).not.toThrow();
  });

  it("re-muting returns to the safe early-out", () => {
    const synth = new ChiptuneSynth();
    synth.setMuted(false);
    synth.setMuted(true);
    expect(synth.muted).toBe(true);
    expect(() => synth.launch()).not.toThrow();
  });
});
