import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import type { SessionData } from '../../session-data.ts';
import type { RowLimit } from '../../settings/row-limit.ts';
import { ROW_LIMIT, rowCount } from '../../settings/row-limit.ts';
import { createCountedList } from '../counted-sessions.ts';
import type { BuiltinSidebarPlugin } from '../plugin.ts';
import { Body } from './body.tsx';
import type { ServerList } from './server-list.ts';
import { readServerList } from './server-list.ts';
import { ServerNumbers, ServerTally } from './title-row.tsx';

const createServerList = (session: SessionData): (() => ServerList) =>
  createCountedList(session, readServerList);

// The MCP servers that the session and its subagents used, and the servers with a problem.
export const mcpPlugin: BuiltinSidebarPlugin<
  { readonly session: SessionData },
  { readonly rowLimit: RowLimit }
> = {
  id: 'mcp',
  title: 'MCP',
  settings: { rowLimit: ROW_LIMIT },
  create: ({ session, settings }) => {
    session.ask('olderMessages', 'mcpServers', 'mcpConfigPaths', 'toolCounts', 'folders');
    return {
      render: (): JSX.Element => {
        const list = createServerList(session);
        return (
          // Each session gets its own body, so its list starts closed.
          <Show when={session.sessionID()} keyed>
            <Body
              list={list()}
              rowLimit={rowCount(settings.rowLimit())}
              onOpenOthers={session.askToolCounts}
            />
          </Show>
        );
      },
      count: (): JSX.Element => {
        const list = createServerList(session);
        return <ServerNumbers list={list()} />;
      },
      summary: (): JSX.Element => {
        const list = createServerList(session);
        return <ServerTally list={list()} />;
      },
    };
  },
};
