import type { JSX } from '@opentui/solid';
import { useTheme } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import { LongList } from '../../parts/long-list.tsx';
import type { RowLimit } from '../../settings/row-limit.ts';

// The running work of one kind: a row with the icon, the name, and the number of all items, and 1 row for each item.
export function Group<Item>(props: {
  readonly icon: string;
  readonly name: string;
  readonly each: ReadonlyArray<Item>;
  // The number of items that the closed list shows.
  readonly limit: RowLimit;
  readonly idOf: (item: Item) => string;
  readonly children: (item: () => Item) => JSX.Element;
}): JSX.Element {
  const theme = useTheme();
  return (
    <>
      <ListRow
        mark={{ glyph: props.icon, color: theme.text.muted }}
        name={{ text: props.name, color: theme.text.muted }}
        detail={String(props.each.length)}
      />
      <LongList each={props.each} idOf={props.idOf} limit={props.limit}>
        {(item): JSX.Element => props.children(item)}
      </LongList>
    </>
  );
}
