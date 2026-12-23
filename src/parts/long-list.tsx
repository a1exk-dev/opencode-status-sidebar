import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { onLeftClick } from './left-click.ts';
import { MoreRow } from './more-row.tsx';

// The state of a list that the parent of the list keeps.
export type OpenState = { readonly open: boolean; readonly onToggle: () => void };

// The items of a Sidebar plugin, one row for each item. A list with more items than the limit shows its first rows,
// and a left click on the last row opens the full list.
export function LongList<Item>(props: {
  readonly each: ReadonlyArray<Item>;
  // The number of items that the closed list shows. `Infinity` gives no limit.
  readonly limit: number;
  // With no `state`, the list keeps its own state, which goes away with the list.
  readonly state?: OpenState;
  readonly children: (item: Item) => JSX.Element;
}): JSX.Element {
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
  const shown = (): ReadonlyArray<Item> => (open() ? props.each : props.each.slice(0, props.limit));
  return (
    <>
      <For each={shown()}>{(item): JSX.Element => props.children(item)}</For>
      <Show when={props.each.length > props.limit}>
        <box width="100%" onMouseDown={onLeftClick(toggle)}>
          <MoreRow open={open()} />
        </box>
      </Show>
    </>
  );
}
