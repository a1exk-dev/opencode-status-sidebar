import type { MouseEvent } from '@opentui/core';
import { MouseButton } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { MoreRow } from './more-row.tsx';

const DEFAULT_LIMIT = 4;

// The items of a Sidebar plugin, one row for each item. A list with more items than the limit shows its first rows,
// and a left click on the last row opens the full list.
export function LongList<Item>(props: {
  readonly each: ReadonlyArray<Item>;
  // The number of rows of the closed list. `Infinity` gives no limit.
  readonly limit?: number;
  readonly children: (item: Item) => JSX.Element;
}): JSX.Element {
  // Each list starts closed. The Plugin does not store this state.
  const [open, setOpen] = createSignal(false);
  const limit = (): number => props.limit ?? DEFAULT_LIMIT;
  const shown = (): ReadonlyArray<Item> => (open() ? props.each : props.each.slice(0, limit()));
  return (
    <>
      <For each={shown()}>{(item): JSX.Element => props.children(item)}</For>
      <Show when={props.each.length > limit()}>
        <box
          width="100%"
          onMouseDown={(event: MouseEvent): void => {
            if (event.button === MouseButton.LEFT) {
              setOpen(!open());
            }
          }}
        >
          <MoreRow open={open()} />
        </box>
      </Show>
    </>
  );
}
