import type { JSX } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
import type { LabelText } from './label.ts';
import type { ListItems } from './long-list.tsx';
import { LongList } from './long-list.tsx';
import { SignRow } from './sign-row.tsx';

// A list that starts closed, below a blank row and a row with a text, for example `16 more available`. A left click on that row
// opens the list, and the next one closes it. With no item, it draws nothing.
export function ClosedList<Item>(
  props: ListItems<Item> & {
    // A string is in the muted color.
    readonly text: LabelText | ReadonlyArray<LabelText>;
    // Runs each time the user opens the list.
    readonly onOpen?: () => void;
  },
): JSX.Element {
  // The Plugin does not store this state, and a change of the items does not change it.
  const [open, setOpen] = createSignal(false);
  const toggle = (): void => {
    if (setOpen(!open())) {
      props.onOpen?.();
    }
  };
  return (
    <Show when={props.each.length > 0}>
      <box width="100%" marginTop={1}>
        <SignRow text={props.text} open={open()} onToggle={toggle} />
      </box>
      <Show when={open()}>
        <LongList each={props.each} idOf={props.idOf} limit={props.limit}>
          {(item): JSX.Element => props.children(item)}
        </LongList>
      </Show>
    </Show>
  );
}
