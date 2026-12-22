import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import type { Holds } from '../../parts/holds.ts';
import { createHolds } from '../../parts/holds.ts';

const SECOND_MS = 1000;

// The one clock of all elapsed times in the list, so that they change together.
export type SecondsClock = Pick<Holds, 'holdWhile'> & {
  // The time in milliseconds. It changes each second while a row holds the clock.
  readonly now: () => number;
};

export function createSecondsClock(): SecondsClock {
  const { held, holdWhile } = createHolds();
  const [tick, setTick] = createSignal(0);
  const now = createMemo(() => {
    tick();
    // The time is old after a pause of the timer, so the first hold also reads it.
    held();
    return Date.now();
  });
  createEffect(() => {
    if (held()) {
      const timer = setInterval(() => setTick((count) => count + 1), SECOND_MS);
      onCleanup(() => clearInterval(timer));
    }
  });
  return { now, holdWhile };
}
