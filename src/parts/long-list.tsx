import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, For, Show } from 'solid-js';
import type { RowLimit } from '../settings/row-limit.ts';
import { onLeftClick } from './left-click.ts';
import { MoreRow } from './more-row.tsx';

// The state of a list that the parent of the list keeps.
export type OpenState = { readonly open: boolean; readonly onToggle: () => void };

// The items of a list, and the row of each of them.
export type ListItems<Item> = {
  readonly each: ReadonlyArray<Item>;
  // Gives the id of an item. Each id occurs 1 time in a list. New data can give a new object for an item, and the row of the
  // item stays while the id is the same.
  readonly idOf: (item: Item) => string;
  // The number of items that the list shows before `↓ more`. With `all`, the list shows each item.
  readonly limit: RowLimit;
  // Draws the row of an item. The function that it gets gives the newest object of the item.
  readonly children: (item: () => Item) => JSX.Element;
};

// The items of a Sidebar plugin, one row for each item. A list with more items than the limit shows its first rows,
// and a left click on the last row opens the full list.
export function LongList<Item>(
  props: ListItems<Item> & {
    // With no `state`, the list keeps its own state, which goes away with the list.
    readonly state?: OpenState;
  },
): JSX.Element {
  // Each list starts closed. The Plugin does not store this state.
  const [ownOpen, setOwnOpen] = createSignal(false);
  const open = (): boolean => props.state?.open ?? ownOpen();
  const toggle = (): void => {
    if (props.state === undefined) {
      setOwnOpen(!ownOpen());
    } else {
      props.state.onToggle();
    }
  };
  const limit = (): number => (props.limit === 'all' ? Number.POSITIVE_INFINITY : props.limit);
  const ids = createMemo(() => props.each.map((item) => props.idOf(item)));
  // `Show` draws no row for a value such as an empty string, so each item is in an object.
  const entries = createMemo(
    () => new Map(props.each.map((item) => [props.idOf(item), { item }] as const)),
  );
  // The ids are the keys of the rows.
  const shown = (): ReadonlyArray<string> => (open() ? ids() : ids().slice(0, limit()));
  return (
    <>
      <For each={shown()}>
        {(id): JSX.Element => (
          <Show when={entries().get(id)}>
            {(entry: () => { readonly item: Item }): JSX.Element =>
              props.children(() => entry().item)
            }
          </Show>
        )}
      </For>
      <Show when={props.each.length > limit()}>
        <box width="100%" onMouseDown={onLeftClick(toggle)}>
          <MoreRow open={open()} />
        </box>
      </Show>
    </>
  );
}
