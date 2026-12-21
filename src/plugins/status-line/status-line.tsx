import type { BoxRenderable, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, For, onCleanup } from 'solid-js';
import type { Keys, Line } from './layout.ts';
import { buildLine, fitLine, STAT_SEPARATOR } from './layout.ts';
import { turnStats } from './stats.ts';
import type { Turn } from './turn.ts';

// A copy of SPINNER_FRAMES of opencode, because the host does not give it to a Plugin.
export const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
export const SPINNER_MS = 80;

export type StatusColors = {
  readonly base: RGBA;
  readonly muted: RGBA;
  readonly accent: RGBA;
  readonly warning: RGBA;
};

type Tone = keyof StatusColors;
type Segment = { readonly text: string; readonly tone: Tone };

function leftSegments(line: Line): Array<Segment> {
  return line.stats.flatMap((stat, index): Array<Segment> => [
    ...(index > 0 ? [{ text: STAT_SEPARATOR, tone: 'muted' as const }] : []),
    { text: `${stat.label} `, tone: 'muted' },
    { text: stat.value, tone: 'base' },
  ]);
}

function rightSegments(line: Line, spinner: string): Array<Segment> {
  const parts: Array<Array<Segment>> = [
    ...(line.spinner ? [[{ text: spinner, tone: 'accent' as const }]] : []),
    // As the host footer does, an armed hint draws the key and the action in the warning color.
    ...line.hints.map((hint): Array<Segment> => [
      { text: hint.key, tone: hint.armed ? 'warning' : 'base' },
      { text: ` ${hint.action}`, tone: hint.armed ? 'warning' : 'muted' },
    ]),
  ];
  return parts.flatMap((part, index) =>
    index > 0 ? [{ text: ' ', tone: 'muted' as const }, ...part] : part,
  );
}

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
