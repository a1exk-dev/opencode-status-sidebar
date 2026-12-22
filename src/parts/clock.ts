import { onAnimationTick } from '@opentui/solid';
import { createMemo, createSignal, onCleanup } from 'solid-js';

const FRAMES_PER_SECOND = 10;

// A circle that fills. The glyphs need a Nerd Font.
const FRAMES = [
  '\u{F0A9E}',
  '\u{F0A9F}',
  '\u{F0AA0}',
  '\u{F0AA1}',
  '\u{F0AA2}',
  '\u{F0AA3}',
  '\u{F0AA4}',
  '\u{F0AA5}',
] as const;

// The frame that a mark shows when the animations are off.
const STILL_GLYPH = '\u{F0AA3}';

// The one clock of all moving marks in the Sidebar. Thus all moving marks show the same frame.
export type MovingClock = {
  // The glyph that each moving mark shows now.
  readonly glyph: () => string;
  // Keeps the clock on until the current Solid owner ends. Each moving mark calls it.
  readonly hold: () => void;
};

// `animations` tells if the animations of opencode are on.
export function createMovingClock(animations: () => boolean): MovingClock {
  const [frame, setFrame] = createSignal(0);
  const [holds, setHolds] = createSignal(0);
  const moving = createMemo(animations);
  const running = createMemo(() => moving() && holds() > 0);
  // An undefined rate stops the clock, and the clock then requests no frames.
  onAnimationTick(
    () => (running() ? FRAMES_PER_SECOND : undefined),
    (_deltaTime, ticks) => {
      setFrame((value) => (value + ticks) % FRAMES.length);
    },
  );
  return {
    glyph: () => (moving() ? (FRAMES[frame()] ?? STILL_GLYPH) : STILL_GLYPH),
    hold: () => {
      setHolds((value) => value + 1);
      onCleanup(() => {
        setHolds((value) => value - 1);
      });
    },
  };
}
