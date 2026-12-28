import { LEVEL_COUNT } from "../lib/levels";

export const HOW_TO_PLAY = [
  {
    heading: "Steer the paddle",
    text: "Move the mouse or drag a finger left and right — or use the arrow keys / A and D. Click, tap or press Space to launch the ball.",
  },
  {
    heading: "Smash the wall",
    text: "Bounce the ball off the paddle to break every brick. Silver rivet bricks take two hits, and the dark steel bricks never break.",
  },
  {
    heading: "Chain the Blast",
    text: "Every brick you hit without letting the ball touch the paddle raises your Blast multiplier (×1 up to ×9). Touching the paddle resets it.",
  },
  {
    heading: "Catch the capsules",
    text: "Broken bricks sometimes drop a capsule: cyan W widens your paddle for 12 seconds, violet M adds two extra balls.",
  },
  {
    heading: "Clear all 10 walls",
    text: `You have three lives. Clear every breakable brick to finish a wall — each wall is faster and trickier than the last. Finish all ${LEVEL_COUNT} to win.`,
  },
] as const;

/** Rules body, shared by the topbar's rules overlay and the menu's How-to-play dialog. */
export function RulesContent() {
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {HOW_TO_PLAY.map((step, i) => (
          <li key={step.heading} className="flex items-start gap-3">
            <span
              className="grid size-7 flex-none place-items-center rounded-lg bg-accent font-display text-sm font-extrabold text-white"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <div>
              <strong className="block font-bold text-ink">{step.heading}</strong>
              <p className="m-0 mt-0.5 text-sm leading-snug text-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Extra credit line shown in the topbar's About panel. */
export function AboutContent() {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="m-0">
        Pixel Brick Blaster is a pixel-art brick breaker with ten hand-built walls, a Blast chain multiplier, power-up
        capsules and chiptune bleeps — all generated in code, with no image or audio files.
      </p>
      <p className="m-0 text-muted">
        Every sprite is drawn from pixel maps in JavaScript and every sound is synthesized live with WebAudio. No ads,
        no tracking, no payments. Best scores are saved on this device only.
      </p>
    </div>
  );
}
