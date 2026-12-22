import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import type { ComponentProps } from 'solid-js';
import { Show } from 'solid-js';
import { createWidth } from '../sidebar/width.ts';
import { cutEnd } from './cut-end.ts';
import { Mark } from './mark.tsx';

// A text and its color. The Sidebar plugin gives the two.
export type Label = { readonly text: string; readonly color: RGBA };

// A name can hold line breaks, for example a shell command. The row has only 1 line.
const oneLine = (text: string): string => text.replaceAll(/\s*[\n\r\t]\s*/g, ' ');

// One item of a Sidebar plugin: the mark, then the name, and the detail at the right edge.
export function ListRow(props: {
  readonly mark: ComponentProps<typeof Mark>['mark'];
  readonly name: Label;
  readonly detail?: Label;
}): JSX.Element {
  const renderer = useRenderer();
  // Before the first layout, the row draws the full name, and the box clips it.
  const measured = createWidth(Number.POSITIVE_INFINITY);
  // An empty detail takes no column from the name.
  const shownDetail = (): Label | undefined =>
    props.detail?.text === '' ? undefined : props.detail;
  return (
    <box flexDirection="row" width="100%" height={1}>
      <Mark mark={props.mark} />
      <box
        flexGrow={1}
        flexShrink={1}
        flexBasis={0}
        overflow="hidden"
        onSizeChange={measured.onSizeChange}
      >
        <text wrapMode="none" fg={props.name.color}>
          {cutEnd(oneLine(props.name.text), measured.width(), renderer.widthMethod)}
        </text>
      </box>
      <Show when={shownDetail()}>
        {(detail: () => Label): JSX.Element => (
          <text flexShrink={0} marginLeft={1} wrapMode="none" fg={detail().color}>
            {oneLine(detail().text)}
          </text>
        )}
      </Show>
    </box>
  );
}
