# pixel-brick-blaster

Pixel Brick Blaster — a pixel-art brick breaker with ten hand-built walls, a Blast chain multiplier, power-up capsules and chiptune bleeps.

- Subdomain: `pixel-brick-blaster.freegamestore.online`
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Test: `pnpm test`
- Deploy: `git push origin main` (auto-deploys to R2 via GitHub Actions)

Free, MIT-licensed, no tracking. Platform conventions live in SKILLS.md:
https://raw.githubusercontent.com/freegamestore-online/platform/main/sites/freegamestore/SKILLS.md
Read it before writing or changing anything.

## Styling
- Tailwind 4 on tokens (ADR-001): `bg-panel`, `bg-paper`, `text-ink`, `text-muted`, `border-line`, `text-accent`, `text-danger`.
- `index.css` holds tokens, `@source`, `@theme inline` and `@layer base` only. No feature classes.
- No inline `style={{}}` unless the value is computed at runtime; comment it `dynamic`.
- Floating UI (menus, dialogs, results) uses an opaque surface: `bg-panel`.
- Never inject CSS from JS. Canvas pixel-art drawing lives in `web/src/lib/art.ts` and `web/src/lib/render.ts`.
- `--bg` stays only for the brand-tokens check. Don't use `--surface`, `--border`, `--glass`, `--dock`, `--error`.
- `pnpm build` runs `scripts/check-styling.mjs` and fails on a regression.

## Game map
- `web/src/lib/levels.ts` — ten wall layouts (`.` `#` `@` `X`), speed and palette shift.
- `web/src/lib/engine.ts` — pure rules + physics (`GameEngine`, DOM-free, unit-tested).
- `web/src/lib/art.ts` — pixel-map sprites baked to canvases (bricks, paddle, ball, capsules, hearts, sky).
- `web/src/lib/render.ts` — draws the 160×240 logical scene; `render-helpers.ts` holds the pixel font + constants.
- `web/src/lib/audio.ts` — `ChiptuneSynth` WebAudio bleeps (mute-gated by `useSound()`).
- `web/src/lib/storage.ts` — validated `localStorage` best records.
- `web/src/components/PlayField.tsx` — frame loop, pointer/keyboard input, crumbs, shake, haptics.
- `web/src/App.tsx` — screens, topbar, pause modal, result overlay.
- `design/` — the approved design-review HTML previews.
