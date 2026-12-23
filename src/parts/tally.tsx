import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createMemo } from 'solid-js';
import { useParts } from './context.ts';
import type { Label, LabelText } from './label.ts';
import { labelOf } from './label.ts';
import { gapThatFits, Labels, labelsFit, SHORT_GAP } from './labels.tsx';
import type { ItemMark } from './mark.tsx';
import { glyphOf } from './mark.tsx';
import { useTitleRoom } from './title-room.ts';

// A mark, and the count of the items in its state. An item with a count of 0 does not show.
export type MarkItem = { readonly mark: ItemMark; readonly count?: number };

// One item of a tally: a mark with or without a count, or a text with no mark. A string is in the
// muted color.
export type TallyItem = MarkItem | LabelText;

const hasMark = (item: TallyItem): item is MarkItem => typeof item !== 'string' && 'mark' in item;

const moves = (item: TallyItem): boolean => hasMark(item) && item.mark === 'in-progress';

const inProgress = (item: TallyItem): boolean =>
  moves(item) || (hasMark(item) && item.mark === 'in-progress-still');

// The items that show. The work in progress is first, and the other items keep their sequence.
function shownItems(items: ReadonlyArray<TallyItem>): ReadonlyArray<TallyItem> {
  const shown = items.filter((item) => !hasMark(item) || item.count !== 0);
  return [...shown.filter(inProgress), ...shown.filter((item) => !inProgress(item))];
}

// The marks and the counts of a folded Sidebar plugin, for the right side of its title row.
// When the items do not fit next to the title, each gap is 1 column shorter. When this form also does not fit, the items of
// `short` replace all items.
export function Tally(props: {
  readonly items: ReadonlyArray<TallyItem>;
  readonly short?: ReadonlyArray<TallyItem>;
}): JSX.Element {
  const parts = useParts();
  const renderer = useRenderer();
  const room = useTitleRoom();
  const label = (item: TallyItem, gap: string): Label => {
    if (!hasMark(item)) {
      return labelOf(item, parts.theme.text.muted);
    }
    const { glyph, color } = glyphOf(item.mark, parts);
    return { text: item.count === undefined ? glyph : glyph + gap + String(item.count), color };
  };
  const labelsOf = (items: ReadonlyArray<TallyItem>, gap: string): ReadonlyArray<Label> =>
    items.map((item) => label(item, gap));
  const shown = createMemo(() => {
    const items = shownItems(props.items);
    return props.short === undefined ||
      labelsFit(labelsOf(items, SHORT_GAP), SHORT_GAP, room(), renderer.widthMethod)
      ? items
      : shownItems(props.short);
  });
  parts.clock.holdWhile(() => shown().some(moves));
  const labelsWith = (gap: string): ReadonlyArray<Label> => labelsOf(shown(), gap);
  const gap = createMemo(() => gapThatFits(labelsWith, room(), renderer.widthMethod));
  const labels = createMemo(() => labelsWith(gap()));
  return <Labels labels={labels()} gap={gap()} />;
}
