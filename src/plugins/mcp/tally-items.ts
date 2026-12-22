import type { TallyItem } from '../../parts/tally.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ServerState, ShownServer } from './server-list.ts';
import { stateMark } from './server-states.ts';

// The states that the folded title row counts, in their sequence.
const SEQUENCE: ReadonlyArray<ServerState> = ['failed', 'needs_auth', 'pending'];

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
    ...SEQUENCE.map((state) => ({
      mark: stateMark(state, theme),
      count: quiet.filter((server) => server.state === state).length,
    })),
    ...(count > 0 ? [{ text: `×${count}`, color: theme.text.muted }] : []),
  ];
}
