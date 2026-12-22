import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { SignRow } from './sign-row.tsx';

// A list that starts closed, below a blank row and a row with a text, for example `16 more available`. A left click on that row
// opens the list, and the next one closes it. With no item, it draws nothing.
export function ClosedList<Item>(props: {
  readonly text: string;
  readonly each: ReadonlyArray<Item>;
  readonly children: (item: Item) => JSX.Element;
}): JSX.Element {
  // The Plugin does not store this state, and a change of the items does not change it.
  const [open, setOpen] = createSignal(false);
  return (
    <Show when={props.each.length > 0}>
      <box width="100%" marginTop={1}>
        <SignRow text={props.text} open={open()} onToggle={() => setOpen(!open())} />
      </box>
      <Show when={open()}>
        <For each={props.each}>{(item): JSX.Element => props.children(item)}</For>
      </Show>
    </Show>
  );
}
