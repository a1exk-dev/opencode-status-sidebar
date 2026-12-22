import { isDeepStrictEqual } from 'node:util';
import type { JSX } from '@opentui/solid';
import { createMemo, Show } from 'solid-js';
import type { SessionData } from '../../session-data.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { Body } from './body.tsx';
import type { ServerList } from './server-list.ts';
import { readServerList } from './server-list.ts';
import { ServerNumbers, ServerTally } from './title-row.tsx';

// The messages change many times while a reply runs. The same servers draw nothing again.
const createServerList = (session: SessionData): (() => ServerList) =>
  createMemo(() => readServerList(session), undefined, { equals: isDeepStrictEqual });

// The MCP servers that the session used, and the servers with a problem.
export function mcpPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls each function inside the error boundary of the Sidebar plugin. Each of them makes its own list, so an
  // error in the list stays inside that boundary.
  return {
    id: 'mcp',
    title: 'MCP',
    render: (): JSX.Element => {
      const list = createServerList(session);
      return (
        // Each session gets its own body, so its list starts closed.
        <Show when={session.sessionID()} keyed>
          <Body list={list()} onOpenOthers={session.askToolCounts} />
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
}
