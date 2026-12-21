import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, For, onCleanup } from 'solid-js';
import { createWidth } from '../width.ts';
import type { Line, Tone } from './layout.ts';
import { buildLine, fitLine, segments } from './layout.ts';
import { turnStats } from './stats.ts';
import type { Turn } from './turn.ts';

// The time between 2 draws of the TG estimate while a reply runs.
const REDRAW_MS = 500;

export type StatusColors = Readonly<Record<Tone, RGBA>>;

// The speed stats of the last turn, with no separator before the first stat.
// `clock` gives the time in ms for the TG estimate. While a reply runs, a timer reads the clock again.
export function StatusLine(props: {
  readonly turn: Turn;
  readonly colors: StatusColors;
  readonly clock: () => number;
}): JSX.Element {
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const [tick, setTick] = createSignal(0);
  createEffect(() => {
    if (!props.turn.running) {
      return;
    }
    const timer = setInterval(() => setTick((count) => count + 1), REDRAW_MS);
    onCleanup(() => clearInterval(timer));
  });
  const line = createMemo((): Line => {
    tick();
    return fitLine(buildLine(turnStats(props.turn, props.clock())), measured.width());
  });
  return (
    <box flexDirection="row" onSizeChange={measured.onSizeChange}>
      <For each={segments(line())}>
        {(segment): JSX.Element => (
          <text wrapMode="none" fg={props.colors[segment.tone]}>
            {segment.text}
          </text>
        )}
      </For>
    </box>
  );
}
