import { measureEditText } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createEffect, createMemo, Index } from 'solid-js';
import { useParts } from './context.ts';
import type { Label } from './list-row.tsx';
import type { Glyph, State } from './mark.tsx';
import { GAP, glyphOf } from './mark.tsx';
import { useTitleRoom } from './title-room.ts';

// The gap when the items do not fit next to the title.
const SHORT_GAP = ' ';

// A mark, and the count of the items in its state. An item with a count of 0 does not show.
type MarkItem = { readonly mark: State | Glyph; readonly count?: number };

// One item of a tally: a mark with or without a count, or a text with no mark.
export type TallyItem = MarkItem | Label;

const inProgress = (item: TallyItem): boolean => 'mark' in item && item.mark === 'in-progress';

// The items that show. The work in progress is first, and the other items keep their sequence.
function shownItems(items: ReadonlyArray<TallyItem>): ReadonlyArray<TallyItem> {
  const shown = items.filter((item) => !('mark' in item) || item.count !== 0);
  return [...shown.filter(inProgress), ...shown.filter((item) => !inProgress(item))];
}

// The marks and the counts of a folded Sidebar plugin, for the right side of its title row.
// When the items do not fit next to the title, each gap is 1 column shorter.
export function Tally(props: { readonly items: ReadonlyArray<TallyItem> }): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  const room = useTitleRoom();
  const shown = createMemo(() => shownItems(props.items));
  const moving = createMemo(() => shown().some(inProgress));
  createEffect(() => {
    if (moving()) {
      parts.clock.hold();
    }
  });
  const label = (item: TallyItem, gap: string): Label => {
    if (!('mark' in item)) {
      return item;
    }
    const { glyph, color } = glyphOf(item.mark, parts);
    return { text: item.count === undefined ? glyph : glyph + gap + String(item.count), color };
  };
  const gap = createMemo(() => {
    const full = shown()
      .map((item) => label(item, GAP).text)
      .join(GAP);
    const columns = measureEditText(full, { widthMethod: renderer.widthMethod });
    return columns <= room() ? GAP : SHORT_GAP;
  });
  return (
    <Index each={shown()}>
      {(item, index): JSX.Element => (
        <text
          flexShrink={0}
          marginLeft={index === 0 ? 0 : gap().length}
          wrapMode="none"
          fg={label(item(), gap()).color}
        >
          {label(item(), gap()).text}
        </text>
      )}
    </Index>
  );
}
