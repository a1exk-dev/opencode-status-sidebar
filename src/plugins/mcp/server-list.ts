import type { McpServer } from '../../host.ts';
import type { SessionData } from '../../session-data.ts';
import type { CountedSession } from '../counted-sessions.ts';
import type { ServerCalls } from './server-calls.ts';
import { namespaceOf, serverCalls } from './server-calls.ts';
import type { ServerSource } from './server-source.ts';
import { serverSource } from './server-source.ts';

export type ServerState = McpServer['status']['status'];

// A server with a row of its own: it has a call, a problem, or a connection in progress.
export type ShownServer = {
  readonly name: string;
  readonly state: ServerState;
  // The text that tells why the server has a problem. It is undefined when the server has no such text.
  readonly error: string | undefined;
  readonly calls: ServerCalls;
};

// A server in the list below `not used`. It has no call, and it is connected or disabled, because a server in each other state
// has a row of its own.
export type OtherServer = {
  readonly name: string;
  readonly state: ServerState;
  // It is undefined while the Plugin does not know the config document of the server.
  readonly source: ServerSource | undefined;
  // The number of tools that the server gives the agent. It is undefined while the Plugin does not know it.
  readonly toolCount: number | undefined;
};

export type ServerList = {
  // The servers with a problem, then the servers with a call that runs, then the others. Each group goes from A to Z.
  readonly shown: ReadonlyArray<ShownServer>;
  // The other servers, from A to Z.
  readonly others: ReadonlyArray<OtherServer>;
  // The number of connected servers.
  readonly connected: number;
  // The number of all servers. It is undefined while opencode does not have the server list.
  readonly total: number | undefined;
};

const NO_CALLS: ServerCalls = { count: 0, progress: undefined, tools: [] };

// The error text can hold the output of the server process, with line breaks at its end.
const errorOf = (status: McpServer['status']): string | undefined =>
  'error' in status ? status.error.trim() || undefined : undefined;

const hasProblem = (state: ServerState): boolean => state === 'needs_auth' || state === 'failed';

function groupOf(server: ShownServer): number {
  if (hasProblem(server.state)) {
    return 0;
  }
  return server.calls.progress === undefined ? 2 : 1;
}

// Joins the server list of opencode with the calls of the counted sessions.
export function readServerList(
  session: SessionData,
  counted: ReadonlyArray<CountedSession>,
): ServerList {
  const servers = session.mcpServers();
  const calls = serverCalls(servers ?? [], counted);
  const isShown = ({ name, status }: McpServer): boolean =>
    calls.has(name) || hasProblem(status.status) || status.status === 'pending';
  const shown = (servers ?? [])
    .filter(isShown)
    .map(({ name, status }): ShownServer => ({
      name,
      state: status.status,
      error: errorOf(status),
      calls: calls.get(name) ?? NO_CALLS,
    }))
    .toSorted((a, b) => groupOf(a) - groupOf(b) || a.name.localeCompare(b.name));
  const paths = session.mcpConfigPaths();
  const folders = { config: session.folders().config, session: session.directory() };
  const toolCounts = session.toolCounts();
  const others = (servers ?? [])
    .filter((server) => !isShown(server))
    .map(({ name, status }): OtherServer => ({
      name,
      state: status.status,
      source: serverSource(paths?.get(name), folders),
      // The server part gives no entry for a namespace with no tool.
      toolCount: toolCounts && (toolCounts.get(namespaceOf(name)) ?? 0),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return {
    shown,
    others,
    connected: (servers ?? []).filter(({ status }) => status.status === 'connected').length,
    total: servers?.length,
  };
}
