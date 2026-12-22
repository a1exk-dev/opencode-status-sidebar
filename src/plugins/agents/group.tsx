import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import { LongList } from '../../parts/long-list.tsx';

// The running work of one kind: a row with the icon, the name, and the number of all items, and 1 row for each item.
export function Group<Item>(props: {
  readonly icon: string;
  readonly name: string;
  readonly each: ReadonlyArray<Item>;
  readonly idOf: (item: Item) => string;
  readonly children: (item: () => Item) => JSX.Element;
}): JSX.Element {
  const parts = useParts();
  const muted = (): RGBA => parts.theme.text.muted;
  // Each change of the work gives new item objects. The IDs are the keys of the rows, so a row stays.
  const ids = (): ReadonlyArray<string> => props.each.map((item) => props.idOf(item));
  const itemOf = (id: string): Item | undefined =>
    props.each.find((item) => props.idOf(item) === id);
  return (
    <>
      <ListRow
        mark={{ glyph: props.icon, color: muted() }}
        name={{ text: props.name, color: muted() }}
        detail={{ text: String(props.each.length), color: muted() }}
      />
      <LongList each={ids()}>
        {(id): JSX.Element => (
          <Show when={itemOf(id)}>
            {(item: () => NonNullable<Item>): JSX.Element => props.children(item)}
          </Show>
        )}
      </LongList>
    </>
  );
}
