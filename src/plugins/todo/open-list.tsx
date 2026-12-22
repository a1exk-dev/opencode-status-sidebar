import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { Index } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { ItemMark } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { Status, TodoItem } from './todo-list.ts';

const NAME_COLORS: Readonly<Record<Status, (theme: SidebarTheme) => RGBA>> = {
  in_progress: ({ text }) => text.base,
  completed: ({ text }) => text.muted,
  pending: ({ text }) => text.muted,
  cancelled: ({ text }) => text.faint,
};

// All items in the sequence of the agent, with 1 row for each item.
export function OpenList(props: {
  readonly items: ReadonlyArray<TodoItem>;
  readonly markOf: (status: Status) => ItemMark;
}): JSX.Element {
  const parts = useParts();
  return (
    <Index each={props.items}>
      {(item): JSX.Element => (
        <ListRow
          mark={props.markOf(item().status)}
          name={{ text: item().name, color: NAME_COLORS[item().status](parts.theme) }}
          struck={item().status === 'cancelled'}
        />
      )}
    </Index>
  );
}
