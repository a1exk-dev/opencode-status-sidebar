import { TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createMemo, Show } from 'solid-js';
import { createWidth } from '../width.ts';
import { cutEnd } from './cut.ts';
import type { Label } from './label.ts';
import { Labels } from './labels.tsx';
import type { ItemMark } from './mark.tsx';
import { GAP, Mark } from './mark.tsx';

// A name can hold line breaks, for example a shell command. The row has only 1 line.
const oneLine = (text: string): string => text.replaceAll(/\s*[\n\r\t]\s*/g, ' ');

const isList = (detail: Label | ReadonlyArray<Label>): detail is ReadonlyArray<Label> =>
  Array.isArray(detail);

// The details that show. An empty detail takes no column from the name.
const shownDetails = (detail: Label | ReadonlyArray<Label> = []): ReadonlyArray<Label> =>
  (isList(detail) ? detail : [detail])
    .filter(({ text }) => text !== '')
    .map(({ text, color }) => ({ text: oneLine(text), color }));

// One item of a Sidebar plugin: the mark, then the name, and 1 or more details at the right edge. A row with no mark starts
// with the name.
export function ListRow(props: {
  // A text before the mark, for example `└ ` for an item that belongs to the item above it.
  readonly lead?: Label | undefined;
  readonly mark?: ItemMark;
  readonly name: Label;
  // Strikes through the name, for example for a cancelled item.
  readonly struck?: boolean;
  readonly detail?: Label | ReadonlyArray<Label>;
  // The gap between 2 details. The default is the gap after a mark.
  readonly detailGap?: string;
}): JSX.Element {
  const renderer = useRenderer();
  // Before the first layout, the row draws the full name, and the box clips it.
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const details = createMemo(() => shownDetails(props.detail));
  return (
    <box flexDirection="row" width="100%" height={1}>
      <Show when={props.lead}>
        {(lead: () => Label): JSX.Element => (
          <text flexShrink={0} wrapMode="none" fg={lead().color}>
            {lead().text}
          </text>
        )}
      </Show>
      <Show when={props.mark}>{(mark: () => ItemMark): JSX.Element => <Mark mark={mark()} />}</Show>
      <box
        flexGrow={1}
        flexShrink={1}
        flexBasis={0}
        overflow="hidden"
        onSizeChange={measured.onSizeChange}
      >
        <text
          wrapMode="none"
          fg={props.name.color}
          attributes={props.struck === true ? TextAttributes.STRIKETHROUGH : TextAttributes.NONE}
        >
          {cutEnd(oneLine(props.name.text), measured.width(), renderer.widthMethod)}
        </text>
      </box>
      <Show when={details().length > 0}>
        <box flexDirection="row" flexShrink={0} marginLeft={1}>
          <Labels labels={details()} gap={props.detailGap ?? GAP} />
        </box>
      </Show>
    </box>
  );
}
