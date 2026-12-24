import { onAnimationTick } from '@opentui/solid';
import { createMemo, createSignal } from 'solid-js';
import type { Holds } from './holds.ts';
import { createHolds } from './holds.ts';

// A moving mark goes through its glyphs at this rate. The renderer draws its frames at its own rate.
const GLYPHS_PER_SECOND = 10;

// A circle that fills. The glyphs need a Nerd Font.
const GLYPHS = [
  '\u{F0A9E}',
  '\u{F0A9F}',
  '\u{F0AA0}',
  '\u{F0AA1}',
  '\u{F0AA2}',
  '\u{F0AA3}',
  '\u{F0AA4}',
  '\u{F0AA5}',
] as const;

// The glyph of the work in progress while it does not move.
export const STILL_GLYPH = '\u{F0AA3}';

// The one clock of all moving marks in the Sidebar. Thus all moving marks show the same glyph.
// Each part with a mark that can move calls `holdWhile`.
export type MovingClock = Pick<Holds, 'holdWhile'> & {
  // The glyph that each moving mark shows now.
  readonly glyph: () => string;
};

// `animations` tells if the animations of opencode are on.
export function createMovingClock(animations: () => boolean): MovingClock {
  const [index, setIndex] = createSignal(0);
  const { held, holdWhile } = createHolds();
  const animated = createMemo(animations);
  const running = createMemo(() => animated() && held());
  // An undefined rate stops the clock, and the clock then requests no frames from the renderer.
  onAnimationTick(
    () => (running() ? GLYPHS_PER_SECOND : undefined),
    (_deltaTime, ticks) => {
      setIndex((value) => (value + ticks) % GLYPHS.length);
    },
  );
  return {
    glyph: () => (animated() ? (GLYPHS[index()] ?? STILL_GLYPH) : STILL_GLYPH),
    holdWhile,
  };
}
