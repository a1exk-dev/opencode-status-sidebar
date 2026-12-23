import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import { LongList } from '../../parts/long-list.tsx';
import { keyedRows } from './keyed-rows.tsx';

// The running work of one kind: a row with the icon, the name, and the number of all items, and 1 row for each item.
export function Group<Item>(props: {
  readonly icon: string;
  readonly name: string;
  readonly each: ReadonlyArray<Item>;
  // The number of items that the closed list shows.
  readonly limit: number;
  readonly idOf: (item: Item) => string;
  readonly children: (item: () => Item) => JSX.Element;
}): JSX.Element {
  const parts = useParts();
  const muted = (): RGBA => parts.theme.text.muted;
  const rows = keyedRows(
    () => props.each,
    (item) => props.idOf(item),
    (item): JSX.Element => props.children(item),
  );
  return (
    <>
      <ListRow
        mark={{ glyph: props.icon, color: muted() }}
        name={{ text: props.name, color: muted() }}
        detail={{ text: String(props.each.length), color: muted() }}
      />
      <LongList each={rows.ids()} limit={props.limit}>
        {rows.row}
      </LongList>
    </>
  );
}
