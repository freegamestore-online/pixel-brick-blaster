/**
 * Chiptune bleeps for Pixel Brick Blaster: square / triangle / sawtooth
 * oscillator blips synthesized live with WebAudio. Zero audio files, zero
 * samples — the whole soundtrack is a few oscillator calls.
 *
 * Platform mute is the law: `muted` mirrors `useSound()` (muted until the
 * player turns sound on in the top bar). Every entry point returns early
 * while `muted`, and muting fades the master gain to zero immediately.
 */

interface ToneOptions {
  type?: OscillatorType;
  vol?: number;
  /** Target frequency to slide to over the note's length. */
  slideTo?: number | null;
  /** Delay in seconds before the note starts. */
  delay?: number;
}

const MASTER_LEVEL = 0.5;

export class ChiptuneSynth {
  /** Mirrors the platform mute toggle. Muted until the player unmutes. */
  muted = true;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  /** Create or resume the shared AudioContext. Safe to call from any user gesture. */
  unlock(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  }

  /** Sync with the platform mute toggle; muting silences everything instantly. */
  setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, now, 0.02);
    if (!muted && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  }

  /** Pause the audio clock (used for the pause modal). */
  suspend(): void {
    const ctx = this.ctx;
    if (ctx && ctx.state === "running") void ctx.suspend().catch(() => undefined);
  }

  /** Resume the audio clock after a pause. */
  resumeContext(): void {
    if (this.muted) return;
    const ctx = this.ctx;
    if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  }

  launch(): void {
    this.tone(392, 0.09, { slideTo: 784, vol: 0.08 });
  }

  paddle(rel: number): void {
    this.tone(240 + rel * 70, 0.07, { slideTo: 320 + rel * 80, vol: 0.08 });
  }

  brick(row: number, chain: number): void {
    this.tone(Math.max(180, 760 - row * 45 + chain * 12), 0.06, { vol: 0.07 });
  }

  clank(): void {
    this.tone(150, 0.08, { vol: 0.09 });
  }

  steel(): void {
    this.tone(110, 0.05, { type: "triangle", vol: 0.09 });
  }

  capsule(): void {
    const notes = [660, 880, 1175];
    notes.forEach((f, i) => this.tone(f, 0.07, { vol: 0.08, delay: i * 0.055 }));
  }

  lifeLost(): void {
    this.tone(420, 0.35, { type: "sawtooth", vol: 0.08, slideTo: 70 });
  }

  levelClear(): void {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this.tone(f, i === 3 ? 0.24 : 0.14, { vol: 0.09, delay: i * 0.09 }));
  }

  gameOver(): void {
    const notes = [330, 247, 165];
    notes.forEach((f, i) => this.tone(f, 0.22, { type: "triangle", vol: 0.1, delay: 0.25 + i * 0.17 }));
  }

  win(): void {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((f, i) => this.tone(f, i === notes.length - 1 ? 0.3 : 0.13, { vol: 0.09, delay: i * 0.085 }));
  }

  private tone(freq: number, dur: number, opts: ToneOptions = {}): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const master = this.master;
    if (!ctx || !master) return;
    const { type = "square", vol = 0.07, slideTo = null, delay = 0 } = opts;
    const t0 = ctx.currentTime + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private ensureContext(): AudioContext | null {
    // The platform mute toggle is the law: never touch Web Audio while muted.
    if (this.muted) return null;
    if (this.ctx) return this.ctx;
    const w = window as typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctor = window.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;

    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
    const master = ctx.createGain();
    master.gain.value = MASTER_LEVEL;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    return ctx;
  }
}
