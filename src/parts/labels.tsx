import type { WidthMethod } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { Index } from 'solid-js';
import { columnsOf } from '../columns.ts';
import type { Label } from './label.ts';
import { GAP } from './mark.tsx';

// The gap when the labels do not fit with the full gap.
export const SHORT_GAP = ' ';

// The gap between the labels of a row with `room` terminal columns. `labelsWith` gives the labels for a gap, because the
// gap can also be inside a label.
export function gapThatFits(
  labelsWith: (gap: string) => ReadonlyArray<Label>,
  room: number,
  widthMethod: WidthMethod,
): string {
  const full = labelsWith(GAP)
    .map(({ text }) => text)
    .join(GAP);
  return columnsOf(full, widthMethod) <= room ? GAP : SHORT_GAP;
}

// Labels next to each other, with a gap between them. The parent is a row.
export function Labels(props: {
  readonly labels: ReadonlyArray<Label>;
  readonly gap: string;
}): JSX.Element {
  return (
    <Index each={props.labels}>
      {(label, index): JSX.Element => (
        <text
          flexShrink={0}
          marginLeft={index === 0 ? 0 : props.gap.length}
          wrapMode="none"
          fg={label().color}
        >
          {label().text}
        </text>
      )}
    </Index>
  );
}
