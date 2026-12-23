import type { JSX } from '@opentui/solid';
import { createContext, createSignal, For, Show, useContext } from 'solid-js';
import { limitOf } from '../../prototypes/m4-settings-view/settings.ts';
import { onLeftClick } from './left-click.ts';
import { MoreRow } from './more-row.tsx';

// The number of rows of a closed list when the Sidebar plugin gives no limit.
export const DEFAULT_LIMIT = 4;
// PROTOTYPE: the id of the Sidebar plugin around a list.
export const ProtoPlugin = createContext<string>();

// The state of a list that the parent of the list keeps.
export type OpenState = { readonly open: boolean; readonly onToggle: () => void };

// The items of a Sidebar plugin, one row for each item. A list with more items than the limit shows its first rows,
// and a left click on the last row opens the full list.
export function LongList<Item>(props: {
  readonly each: ReadonlyArray<Item>;
  // The number of rows of the closed list. `Infinity` gives no limit.
  readonly limit?: number;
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
  const id = useContext(ProtoPlugin);
  const limit = (): number => props.limit ?? limitOf(id);
  const shown = (): ReadonlyArray<Item> => (open() ? props.each : props.each.slice(0, limit()));
  return (
    <>
      <For each={shown()}>{(item): JSX.Element => props.children(item)}</For>
      <Show when={props.each.length > limit()}>
        <box width="100%" onMouseDown={onLeftClick(toggle)}>
          <MoreRow open={open()} />
        </box>
      </Show>
    </>
  );
}
