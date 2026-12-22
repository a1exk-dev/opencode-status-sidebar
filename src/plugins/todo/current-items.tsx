import type { JSX } from '@opentui/solid';
import { Index } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { ItemMark } from '../../parts/mark.tsx';
import { Mark } from '../../parts/mark.tsx';
import type { Status, TodoItem } from './todo-list.ts';

// The work of now: each item in progress, or else the first pending item. With no open item, it is `all done`.
export function CurrentItems(props: {
  readonly items: ReadonlyArray<TodoItem>;
  readonly markOf: (status: Status) => ItemMark;
}): JSX.Element {
  const parts = useParts();
  const current = (): ReadonlyArray<TodoItem> => {
    const active = props.items.filter(({ status }) => status === 'in_progress');
    return active.length > 0
      ? active
      : props.items.filter(({ status }) => status === 'pending').slice(0, 1);
  };
  return (
    <>
      {current().length > 0 ? (
        <Index each={current()}>
          {(item): JSX.Element => (
            <box flexDirection="row" width="100%">
              <Mark mark={props.markOf(item().status)} />
              {/* The box keeps each row of a long name to the right of the mark. */}
              <box flexGrow={1} flexShrink={1} flexBasis={0}>
                <text wrapMode="word" fg={parts.theme.text.base}>
                  {item().name}
                </text>
              </box>
            </box>
          )}
        </Index>
      ) : (
        <ListRow mark="done" name={{ text: 'all done', color: parts.theme.text.muted }} />
      )}
    </>
  );
}
