import type { BoxRenderable, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, For, onCleanup } from 'solid-js';
import type { Keys, Line, Segment, Tone } from './layout.ts';
import { buildLine, fitLine, leftSegments, rightSegments, SPINNER_FRAMES } from './layout.ts';
import { turnStats } from './stats.ts';
import type { Turn } from './turn.ts';

const SPINNER_MS = 80;

export type StatusColors = Readonly<Record<Tone, RGBA>>;

function Segments(props: {
  readonly segments: Array<Segment>;
  readonly colors: StatusColors;
}): JSX.Element {
  return (
    <box flexDirection="row">
      <For each={props.segments}>
        {(segment): JSX.Element => (
          <text wrapMode="none" fg={props.colors[segment.tone]}>
            {segment.text}
          </text>
        )}
      </For>
    </box>
  );
}

// 1 row: the speed stats of the last turn on the left, the spinner and the key hints on the right.
// `armed` is true while the Plugin copy of the interrupt press count is more than 0.
// `clock` gives the time in ms for the TG estimate. The Status line reads it again on each spinner frame.
export function StatusLine(props: {
  readonly turn: Turn;
  readonly keys: Keys;
  readonly colors: StatusColors;
  readonly armed: boolean;
  readonly clock: () => number;
}): JSX.Element {
  const [width, setWidth] = createSignal(Number.POSITIVE_INFINITY);
  const [frame, setFrame] = createSignal(0);
  createEffect(() => {
    if (!props.turn.running) {
      return;
    }
    const timer = setInterval(
      () => setFrame((index) => (index + 1) % SPINNER_FRAMES.length),
      SPINNER_MS,
    );
    onCleanup(() => clearInterval(timer));
  });
  const line = createMemo((): Line => {
    frame();
    const stats = turnStats(props.turn, props.clock());
    return fitLine(buildLine(stats, props.turn.running, props.keys, props.armed), width());
  });
  return (
    <box
      width="100%"
      flexDirection="row"
      justifyContent="space-between"
      onSizeChange={function (this: BoxRenderable): void {
        setWidth(this.width);
      }}
    >
      <Segments segments={leftSegments(line())} colors={props.colors} />
      <Segments
        segments={rightSegments(line(), SPINNER_FRAMES[frame()] ?? '')}
        colors={props.colors}
      />
    </box>
  );
}
