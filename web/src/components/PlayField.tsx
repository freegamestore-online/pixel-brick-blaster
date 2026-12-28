import { HAPTICS, useHaptics, useShake } from "@freegamestore/games";
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { brickColour, createPixelArt, type PixelArt } from "../lib/art";
import type { ChiptuneSynth } from "../lib/audio";
import { H, PADDLE_Y, W, type GameEngine, type GameEvent, type GameResult } from "../lib/engine";
import { createFx, drawScene, FX_COLOURS, pushCrumbs, pushPopup, stepFx, type RenderFx } from "../lib/render";

interface PlayFieldProps {
  engine: GameEngine;
  synth: ChiptuneSynth;
  paused: boolean;
  onHud: (score: number) => void;
  onFinish: (result: GameResult) => void;
}

interface Geom {
  ox: number;
  oy: number;
  scale: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const LEFT_KEYS = new Set(["ArrowLeft", "a", "A"]);
const RIGHT_KEYS = new Set(["ArrowRight", "d", "D"]);

/**
 * The playable screen: a full-area canvas that renders the 160×240 pixel-art
 * scene scaled to fit (nearest-neighbour, centered), plus pointer/keyboard
 * input, the frame loop and event-driven juice (crumbs, popups, shake, bleeps).
 */
export function PlayField({ engine, synth, paused, onHud, onFinish }: PlayFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HTMLCanvasElement | null>(null);
  const sceneCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const artRef = useRef<PixelArt | null>(null);
  const geomRef = useRef<Geom>({ ox: 0, oy: 0, scale: 1 });

  const shaky = useShake(containerRef);
  const haptics = useHaptics();

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const synthRef = useRef(synth);
  synthRef.current = synth;
  const onHudRef = useRef(onHud);
  onHudRef.current = onHud;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const shakeRef = useRef(shaky);
  shakeRef.current = shaky;
  const hapticsRef = useRef(haptics);
  hapticsRef.current = haptics;

  const fxRef = useRef<RenderFx>(createFx());
  const lastScoreRef = useRef(-1);
  const finishAtRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  function handleEvents(events: GameEvent[], now: number): void {
    const fx = fxRef.current;
    const syn = synthRef.current;
    const hap = hapticsRef.current;
    for (const ev of events) {
      switch (ev.type) {
        case "launch":
          syn.launch();
          fx.paddleFlash = Math.max(fx.paddleFlash, 0.6);
          break;
        case "paddle-hit":
          syn.paddle(ev.rel);
          fx.paddleFlash = 1;
          pushCrumbs(fx, ev.x, PADDLE_Y + 1, 3, FX_COLOURS.paddle);
          break;
        case "brick-hit": {
          const colour = brickColour(ev.colourIndex);
          if (ev.destroyed) {
            syn.brick(ev.row, ev.chain);
            pushCrumbs(fx, ev.x, ev.y, 9, colour);
            fx.shake = Math.min(2.2, 0.5 + ev.chain * 0.22);
            hap.pulse(6);
          } else {
            syn.clank();
            pushCrumbs(fx, ev.x, ev.y, 4, FX_COLOURS.ice);
          }
          pushPopup(fx, ev.x, ev.y - 2, `+${ev.points}`, ev.chain >= 3 ? FX_COLOURS.gold : FX_COLOURS.popup);
          break;
        }
        case "steel-hit":
          syn.steel();
          fx.shake = Math.max(fx.shake, 0.5);
          pushCrumbs(fx, ev.x, ev.y, 3, FX_COLOURS.ice);
          break;
        case "capsule": {
          syn.capsule();
          hap.pulse(HAPTICS.clear);
          const colour = ev.dropType === "W" ? FX_COLOURS.paddle : FX_COLOURS.violet;
          pushCrumbs(fx, ev.x, ev.y, 10, colour);
          pushPopup(fx, ev.x, ev.y - 6, ev.dropType === "W" ? "WIDE!" : "MULTI!", colour);
          break;
        }
        case "drop-spawn":
          break;
        case "ball-lost":
          syn.lifeLost();
          hap.pulse(HAPTICS.gameOver);
          shakeRef.current();
          break;
        case "level-clear":
          syn.levelClear();
          hap.pulse(HAPTICS.clear);
          fx.shake = 1.5;
          pushCrumbs(fx, W / 2, 110, 16, FX_COLOURS.gold);
          break;
        case "level-start":
          fx.intro = { title: `LEVEL ${ev.level}`, subtitle: ev.levelName, life: 1.8, maxLife: 1.8 };
          fx.crumbs.length = 0;
          fx.popups.length = 0;
          fx.shake = 0;
          break;
        case "game-over":
          syn.gameOver();
          hap.pulse(HAPTICS.gameOver);
          finishAtRef.current = now + 1500;
          break;
        case "won":
          syn.win();
          hap.pulse(HAPTICS.clear);
          finishAtRef.current = now + 1000;
          break;
      }
    }
    if (engine.score !== lastScoreRef.current) {
      lastScoreRef.current = engine.score;
      onHudRef.current(engine.score);
    }
  }
  const handleEventsRef = useRef(handleEvents);
  handleEventsRef.current = handleEvents;

  function pointerLogicalX(e: ReactPointerEvent<HTMLDivElement>): number {
    const container = containerRef.current;
    if (!container) return W / 2;
    const rect = container.getBoundingClientRect();
    const g = geomRef.current;
    if (rect.width <= 0 || g.scale <= 0) return W / 2;
    return clamp((e.clientX - rect.left - g.ox) / g.scale, 0, W);
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>): void {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pausedRef.current) return;
    synthRef.current.unlock();
    engine.setPointerX(pointerLogicalX(e));
    if (engine.phase === "ready") {
      const now = performance.now();
      handleEventsRef.current(engine.launch(), now);
    }
    e.preventDefault();
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>): void {
    if (pausedRef.current) return;
    engine.setPointerX(pointerLogicalX(e));
  }

  // Keyboard: ← → / A D steer, Space launches
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (LEFT_KEYS.has(e.key)) {
        synthRef.current.unlock();
        e.preventDefault();
        if (!pausedRef.current) engine.nudge(-16);
      } else if (RIGHT_KEYS.has(e.key)) {
        synthRef.current.unlock();
        e.preventDefault();
        if (!pausedRef.current) engine.nudge(16);
      } else if (e.key === " " || e.key === "Spacebar") {
        synthRef.current.unlock();
        e.preventDefault();
        if (!pausedRef.current && engine.phase === "ready") {
          const now = performance.now();
          handleEventsRef.current(engine.launch(), now);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [engine]);

  // Pause freezes the frame clock and the chiptune audio clock
  useEffect(() => {
    if (paused) synthRef.current.suspend();
    else synthRef.current.resumeContext();
  }, [paused]);

  // Main loop: tick the engine (when not paused), update effects, render
  useEffect(() => {
    const scene = document.createElement("canvas");
    scene.width = W;
    scene.height = H;
    const sctx = scene.getContext("2d");
    if (sctx) {
      sctx.imageSmoothingEnabled = false;
      sceneRef.current = scene;
      sceneCtxRef.current = sctx;
      artRef.current = createPixelArt();
    }

    let raf = 0;
    let last = performance.now();
    let time = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      if (!pausedRef.current) {
        time += dt;
        const events = engine.tick(dt);
        handleEventsRef.current(events, now);
        stepFx(fxRef.current, dt);
        if (finishAtRef.current !== null && now >= finishAtRef.current && !finishedRef.current) {
          finishedRef.current = true;
          onFinishRef.current(engine.result());
        }
      }

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (cw <= 0 || ch <= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const bw = Math.round(cw * dpr);
      const bh = Math.round(ch * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const scale = Math.min(cw / W, ch / H);
      const dw = W * scale;
      const dh = H * scale;
      const ox = (cw - dw) / 2;
      const oy = (ch - dh) / 2;
      geomRef.current = { ox, oy, scale };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = FX_COLOURS.backdrop;
      ctx.fillRect(0, 0, cw, ch);

      const art = artRef.current;
      const sceneCtx = sceneCtxRef.current;
      if (art && sceneCtx) {
        drawScene(sceneCtx, art, engine, fxRef.current, time);
        ctx.drawImage(scene, 0, 0, W, H, ox, oy, dw, dh);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Pixel Brick Blaster playfield. Move the paddle with the mouse, touch, arrow keys or A and D; press Space or tap to launch the ball."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onContextMenu={(e) => e.preventDefault()}
      className="relative h-full w-full touch-none select-none overflow-hidden"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
    </div>
  );
}
