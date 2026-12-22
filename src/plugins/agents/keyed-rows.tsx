import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';

// Each change of the work gives new item objects. With the IDs as the keys of the rows, a row stays.
export type KeyedRows = {
  readonly ids: () => ReadonlyArray<string>;
  // Gives the row of the item with the ID.
  readonly row: (id: string) => JSX.Element;
};

export function keyedRows<Item>(
  items: () => ReadonlyArray<Item>,
  idOf: (item: Item) => string,
  row: (item: () => Item) => JSX.Element,
): KeyedRows {
  return {
    ids: () => items().map(idOf),
    row: (id): JSX.Element => (
      <Show when={items().find((item) => idOf(item) === id)}>
        {(item: () => NonNullable<Item>): JSX.Element => row(item)}
      </Show>
    ),
  };
}
