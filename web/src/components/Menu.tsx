import { GameButton, GameModal, useSound } from "@freegamestore/games";
import { useEffect, useRef, useState } from "react";
import { LEVEL_COUNT } from "../lib/levels";
import { drawLogo } from "../lib/logo";
import type { BestRecord } from "../lib/storage";
import { RulesContent } from "./Rules";

function LogoCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (canvas) drawLogo(canvas);
  }, []);
  return (
    <canvas
      ref={ref}
      width={612}
      height={52}
      aria-hidden="true"
      className="h-auto w-full max-w-[19rem] [image-rendering:pixelated] [@media(max-height:420px)]:max-w-[12rem]"
    />
  );
}

interface MenuProps {
  best: BestRecord;
  onPlay: () => void;
}

/** Title menu: brick-built logo, Play, How to play and local best stats. */
export function Menu({ best, onPlay }: MenuProps) {
  const { muted } = useSound();
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <section
      aria-labelledby="menu-title"
      className="relative h-full w-full overflow-hidden bg-paper bg-[radial-gradient(120%_70%_at_50%_0%,var(--accent-soft)_0%,transparent_65%)] text-ink"
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col items-center justify-center gap-3 px-4 py-3 text-center [@media(max-height:420px)]:gap-1.5 [@media(max-height:420px)]:py-2">
        <LogoCanvas />
        <h1
          id="menu-title"
          className="m-0 font-display text-2xl font-extrabold leading-none tracking-tight text-ink sm:text-3xl [@media(max-height:420px)]:text-xl"
        >
          Pixel Brick Blaster
        </h1>
        <p className="m-0 hidden text-xs leading-snug text-muted [@media(min-height:430px)]:block sm:text-sm">
          Smash the bricks. Chain the blast. A pixel-art arcade wall-breaker with chiptune bleeps.
        </p>
        {muted ? (
          <p className="m-0 text-[0.68rem] leading-tight text-muted">
            ♪ Sound is off — tap the speaker in the top bar for chiptune bleeps.
          </p>
        ) : null}

        <div className="flex w-full max-w-[17rem] flex-col gap-2">
          <GameButton variant="primary" size="lg" block onClick={onPlay}>
            Play
          </GameButton>
          <GameButton variant="secondary" size="md" block onClick={() => setHelpOpen(true)}>
            How to play
          </GameButton>
        </div>

        <dl className="m-0 grid w-full max-w-[17rem] grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-line bg-panel px-1 py-1.5">
            <dt className="text-[0.58rem] font-bold uppercase tracking-wider text-muted">Best</dt>
            <dd className="m-0 font-display text-base font-extrabold tabular-nums text-ink sm:text-lg">
              {best.bestScore > 0 ? best.bestScore.toLocaleString("en-US") : "—"}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-panel px-1 py-1.5">
            <dt className="text-[0.58rem] font-bold uppercase tracking-wider text-muted">Level</dt>
            <dd className="m-0 font-display text-base font-extrabold tabular-nums text-ink sm:text-lg">
              {best.bestLevel > 0 ? `${best.bestLevel}/${LEVEL_COUNT}` : "—"}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-panel px-1 py-1.5">
            <dt className="text-[0.58rem] font-bold uppercase tracking-wider text-muted">Chain</dt>
            <dd className="m-0 font-display text-base font-extrabold tabular-nums text-ink sm:text-lg">
              {best.maxChain > 0 ? `×${best.maxChain}` : "—"}
            </dd>
          </div>
        </dl>

        {best.wins > 0 ? (
          <p className="m-0 text-[0.68rem] font-semibold text-accent">
            ★ All {LEVEL_COUNT} walls blasted{best.wins > 1 ? ` ×${best.wins}` : ""}
          </p>
        ) : null}

        <a
          href="https://freegamestore.online"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden text-[0.66rem] font-semibold text-muted underline-offset-2 hover:text-accent hover:underline [@media(min-height:430px)]:block"
        >
          Built for FreeGameStore
        </a>
      </div>

      <GameModal open={helpOpen} onClose={() => setHelpOpen(false)} title="How to play">
        <RulesContent />
      </GameModal>
    </section>
  );
}
