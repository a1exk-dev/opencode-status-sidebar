import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, For, onCleanup } from 'solid-js';
import { createWidth } from '../width.ts';
import type { Stat, Tone } from './layout.ts';
import { fitStats, formatStats, minStatsWidth, statsWidth, toSegments } from './layout.ts';
import { turnStats } from './stats.ts';
import type { Turn } from './turn.ts';

// The time between 2 draws of the TG estimate while a reply runs.
const REDRAW_MS = 500;

export type SpeedStatsColors = Readonly<Record<Tone, RGBA>>;

// Much larger than the `flexShrink={1}` of the opencode items, also when the opencode items are 100 times wider than the
// speed stats. A value less than 1 does not work: Yoga then divides only a part of the shrink.
const SHRINK_FIRST = 10_000;

// The speed stats of the last turn, with no separator before the first stat.
// `clock` gives the time in ms for the TG estimate. While a reply runs, a timer reads the clock again.
export function SpeedStats(props: {
  readonly turn: Turn;
  readonly colors: SpeedStatsColors;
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
  const allStats = createMemo((): Array<Stat> => {
    tick();
    return formatStats(turnStats(props.turn, props.clock()));
  });
  const shownStats = createMemo((): Array<Stat> => fitStats(allStats(), measured.width()));
  // The outer box has the width of all stats, and it shrinks when the row is narrower. Its width thus does not depend
  // on the stats that `fitStats` keeps. The left box of the opencode footer row has `flexGrow`. Next to that left box,
  // a box with the width of its content shrinks to 0.
  // The left box of the opencode row also has `flexShrink={1}`. Yoga divides the shrink in the ratio of `flexShrink`
  // times the width. With `SHRINK_FIRST`, the outer box thus takes almost all of the shrink. The outer box gets the
  // free width after the opencode items and the gaps. The left box shrinks only when the outer box has the width of TG.
  return (
    <box
      width={statsWidth(allStats())}
      maxWidth="100%"
      minWidth={minStatsWidth(allStats())}
      flexShrink={SHRINK_FIRST}
      onSizeChange={measured.onSizeChange}
    >
      <box flexDirection="row">
        <For each={toSegments(shownStats())}>
          {(segment): JSX.Element => (
            <text wrapMode="none" fg={props.colors[segment.tone]}>
              {segment.text}
            </text>
          )}
        </For>
      </box>
    </box>
  );
}
