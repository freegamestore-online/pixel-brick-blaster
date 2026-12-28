# Pixel Brick Blaster

**Smash the bricks. Chain the blast.**

A pixel-art brick breaker for [FreeGameStore](https://freegamestore.online): bounce the ball off your paddle, break every brick in the wall, and chain hits without touching the paddle to raise the **Blast** multiplier (×1 → ×9). Catch capsules for a wide paddle or multi-ball, clear ten hand-built walls, and don't drop the ball.

- **10 hand-built walls** — Heart Wall, Invader, Pyramid, Checkerboard, Castle Gate, Smiley, Hourglass, Fortress, Skull, Final Blast
- **Brick types** — 1-hit bricks in five row colours, 2-hit silver rivet bricks (they crack on the first hit), and unbreakable steel bricks
- **Blast chain** — each brick hit without a paddle touch multiplies points (×1 → ×9)
- **Power-up capsules** — cyan `W` widens the paddle for 12 s, violet `M` adds two balls
- **Hand-drawn pixel art, generated in code** — every sprite is a pixel map baked to canvases: brick-built logo, beveled bricks, ivory paddle, pixel ball with after-image trail, hearts, capsules, crescent moon, Bayer-dithered night sky, two mountain ridges, twinkling stars. Zero image files.
- **Chiptune sound** — square / triangle / sawtooth bleeps synthesized live with WebAudio. Zero audio files.
- **Controls** — mouse / touch drag to steer, click / tap / `Space` to launch; `←` `→` or `A` `D` to steer. Pause from the topbar.
- **Local saves** — best score, furthest level, longest chain and full-clear count in `localStorage` (validated + clamped).
- **Tiny** — ~40 KB gzipped JavaScript against the 300 KB budget. MIT licensed, zero ads, zero tracking, zero payments.

## How to play

1. Press **Play**, then click / tap the screen or press **Space** to launch the ball.
2. Steer the paddle with the mouse, a finger, or `←` `→` / `A` `D`.
3. Break every breakable brick to clear the wall. Silver `@` bricks take two hits; dark steel `X` bricks never break.
4. Hits without a paddle touch raise the Blast chain (×1 up to ×9). Touching the paddle resets it.
5. Catch `W` (wide paddle, 12 s) and `M` (multi-ball) capsules. You have three lives.
6. Clear all ten walls to win — each wall is faster and trickier than the last.

## Develop

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # vitest: engine rules, walls, saves, audio gate, app flows
pnpm typecheck
pnpm build        # styling guard + Vite production build
```

Platform checks (FreeGameStore CLI):

```bash
npx -y @freegamestore/cli@latest check        # compliance
pnpm exec playwright install chromium         # one-time, for the viewport check
npx -y @freegamestore/cli@latest screencheck --url http://localhost:4173/ --dir . --screenshots
```

> `screencheck --url` expects a running preview (`pnpm --filter @pixel-brick-blaster/web exec vite preview --port 4173`); the CLI's file-mode manifest lookup predates the inline-manifest template.

Publish: commit, then `npx -y @freegamestore/cli@latest publish` from this folder (provisions `freegamestore-online/pixel-brick-blaster` + `pixel-brick-blaster.freegamestore.online`).

## Project map

```
web/src/
  lib/levels.ts         ten wall layouts + pace + palette shift
  lib/engine.ts         pure rules & physics: paddle, balls, bricks, drops, chain, lives, levels
  lib/art.ts            pixel-map sprites + dithered sky background (baked to canvases)
  lib/render-helpers.ts 160×240 constants, Bayer matrix, 3×5 pixel font
  lib/render.ts         draws one frame (sky, bricks, paddle, crumbs, HUD, banners)
  lib/audio.ts          ChiptuneSynth: WebAudio bleeps, gated on the platform mute
  lib/storage.ts        validated localStorage best records
  components/Menu.tsx       brick-built logo canvas + Play / How to play + best stats
  components/PlayField.tsx  rAF loop, pointer + keyboard input, particles, shake, haptics
  components/Rules.tsx      How-to-play steps + About credits
  App.tsx               screens, topbar, pause modal, result overlay
design/                 approved design-review previews (HTML)
```

Built with React 19, TypeScript, Vite, Tailwind 4 on platform tokens and the `@freegamestore/games` SDK (`GameShell`, `GameTopbar`, `GameModal`, `GameResultScreen`, `useSound`, feel kit). The canvas art uses its own retro palette and lives in `.ts` modules so DOM chrome stays on platform tokens.
