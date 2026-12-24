import type { TallyItem } from '../../parts/tally.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ShownServer } from './server-list.ts';
import { STATE_RULES, stateMark } from './server-states.ts';

// 1 item for each state of the servers that has a position in the folded title row.
const stateItems = (
  servers: ReadonlyArray<ShownServer>,
  theme: SidebarTheme,
): ReadonlyArray<TallyItem> =>
  Array.from(
    Map.groupBy(servers, ({ state }) => state),
    ([state, { length }]) => ({
      position: STATE_RULES[state].tallyPosition,
      item: { mark: stateMark(state, theme), count: length },
    }),
  )
    .flatMap(({ position, item }) => (position === undefined ? [] : [{ position, item }]))
    .toSorted((a, b) => a.position - b.position)
    .map(({ item }) => item);

// The items of the folded title row: the servers with a call that runs, the servers in each state, and the count of all calls.
export function tallyItems(
  servers: ReadonlyArray<ShownServer>,
  theme: SidebarTheme,
): ReadonlyArray<TallyItem> {
  const running = servers.filter(({ calls }) => calls.progress !== undefined);
  // A server with a call that runs does not count in its state.
  const quiet = servers.filter(({ calls }) => calls.progress === undefined);
  const count = servers.reduce((sum, { calls }) => sum + calls.count, 0);
  return [
    {
      // The mark moves when the mark of 1 or more of the servers moves.
      mark: running.some(({ calls }) => calls.progress === 'in-progress')
        ? 'in-progress'
        : 'in-progress-still',
      count: running.length,
    },
    ...stateItems(quiet, theme),
    ...(count > 0 ? [{ text: `×${count}`, color: theme.text.muted }] : []),
  ];
}
