import { GameButton, GameModal, GameResultScreen, GameShell, GameTopbar, useSound } from "@freegamestore/games";
import { useCallback, useEffect, useRef, useState } from "react";
import { Menu } from "./components/Menu";
import { PlayField } from "./components/PlayField";
import { AboutContent, RulesContent } from "./components/Rules";
import { ChiptuneSynth } from "./lib/audio";
import { GameEngine, type GameResult } from "./lib/engine";
import { LEVEL_COUNT } from "./lib/levels";
import { loadBest, saveResult, type BestRecord } from "./lib/storage";

interface Outcome {
  result: GameResult;
  isNewBest: boolean;
  isNewLevel: boolean;
}

/** Keeps the chiptune synth in step with the platform mute toggle (inside <GameShell>). */
function SoundSync({ synth }: { synth: ChiptuneSynth }) {
  const { muted } = useSound();
  useEffect(() => {
    synth.setMuted(muted);
  }, [muted, synth]);
  return null;
}

function ResultOverlay({ outcome, onRetry, onMenu }: { outcome: Outcome; onRetry: () => void; onMenu: () => void }) {
  const { muted } = useSound();
  const { result } = outcome;

  if (result.won) {
    return (
      <GameResultScreen
        tone="win"
        eyebrow="ALL 10 WALLS BLASTED"
        title="Wall blaster!"
        message={`Every wall cleared with ${result.lives} ${result.lives === 1 ? "life" : "lives"} to spare.`}
        stats={[
          { label: "Score", value: result.score },
          { label: "Best chain", value: `×${result.maxChain}` },
          { label: "Bricks", value: result.bricksBroken },
          { label: "Lives left", value: result.lives },
        ]}
        badge={outcome.isNewBest ? "New best!" : undefined}
        action={{ label: "Play again", onClick: onRetry }}
      >
        <div className="flex flex-col gap-2">
          <GameButton variant="secondary" block onClick={onMenu}>
            Main menu
          </GameButton>
          {muted ? (
            <p className="m-0 text-center text-xs text-muted">
              Turn sound on in the top bar to hear the chiptune bleeps next time.
            </p>
          ) : null}
        </div>
      </GameResultScreen>
    );
  }

  return (
    <GameResultScreen
      tone="lose"
      eyebrow={`LEVEL ${result.level} · ${result.levelName}`}
      title="Game over"
      message={`The wall held this time — you reached level ${result.level} of ${LEVEL_COUNT}.`}
      stats={[
        { label: "Score", value: result.score },
        { label: "Level", value: `${result.level}/${LEVEL_COUNT}` },
        { label: "Best chain", value: `×${result.maxChain}` },
        { label: "Bricks", value: result.bricksBroken },
      ]}
      badge={outcome.isNewBest ? "New best!" : outcome.isNewLevel ? "Furthest yet!" : undefined}
      action={{ label: "Try again", onClick: onRetry }}
    >
      <div className="flex flex-col gap-2">
        <GameButton variant="secondary" block onClick={onMenu}>
          Main menu
        </GameButton>
        {muted ? (
          <p className="m-0 text-center text-xs text-muted">Turn sound on in the top bar to hear the chiptune bleeps.</p>
        ) : null}
      </div>
    </GameResultScreen>
  );
}

export default function App() {
  const synthRef = useRef<ChiptuneSynth | null>(null);
  if (synthRef.current === null) synthRef.current = new ChiptuneSynth();
  const synth = synthRef.current;

  const [best, setBest] = useState<BestRecord>(() => loadBest());
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const engineRef = useRef(engine);
  engineRef.current = engine;
  const bestRef = useRef(best);
  bestRef.current = best;
  const outcomeRef = useRef(outcome);
  outcomeRef.current = outcome;

  const startRun = useCallback(() => {
    const next = new GameEngine();
    setEngine(next);
    setRunKey((k) => k + 1);
    setPaused(false);
    setScore(0);
    setOutcome(null);
    synthRef.current?.unlock();
  }, []);

  const toMenu = useCallback(() => {
    setEngine(null);
    setOutcome(null);
    setPaused(false);
    setScore(0);
  }, []);

  const handleFinish = useCallback((result: GameResult) => {
    const saved = saveResult(bestRef.current, result);
    setBest(saved.best);
    setOutcome({ result, isNewBest: saved.isNewBest, isNewLevel: saved.isNewLevel });
  }, []);

  const togglePause = useCallback(() => {
    const current = engineRef.current;
    if (!current || outcomeRef.current) return;
    if (current.phase === "gameover" || current.phase === "won") return;
    setPaused((p) => !p);
  }, []);

  // Auto-pause when the tab goes away so a hidden tab never loses a ball.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      const current = engineRef.current;
      if (current && !outcomeRef.current && current.phase !== "gameover" && current.phase !== "won") {
        setPaused(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const topbar = engine ? (
    <GameTopbar
      title="Pixel Brick Blaster"
      showScore
      score={score}
      onPlayPause={outcome ? undefined : togglePause}
      paused={paused && !outcome}
      onRestart={outcome ? undefined : startRun}
      rules={<RulesContent />}
      about={<AboutContent />}
    />
  ) : (
    <GameTopbar title="Pixel Brick Blaster" rules={<RulesContent />} about={<AboutContent />} />
  );

  const showPause = engine !== null && paused && outcome === null;

  return (
    <GameShell topbar={topbar}>
      <SoundSync synth={synth} />
      {engine ? (
        <PlayField
          key={runKey}
          engine={engine}
          synth={synth}
          paused={paused && outcome === null}
          onHud={setScore}
          onFinish={handleFinish}
        />
      ) : (
        <Menu best={best} onPlay={startRun} />
      )}

      <GameModal open={showPause} onClose={() => setPaused(false)} title="Paused">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-muted">The bricks will wait. Take a breath.</p>
          <div className="flex flex-col gap-2">
            <GameButton variant="primary" block onClick={() => setPaused(false)}>
              Resume
            </GameButton>
            <GameButton variant="secondary" block onClick={startRun}>
              Restart
            </GameButton>
            <GameButton variant="ghost" block onClick={toMenu}>
              Main menu
            </GameButton>
          </div>
        </div>
      </GameModal>

      {engine && outcome ? <ResultOverlay outcome={outcome} onRetry={startRun} onMenu={toMenu} /> : null}
    </GameShell>
  );
}
