import type { McpServer } from '../../host.ts';
import type { SessionData } from '../../session-data.ts';
import { beforeRevert } from '../before-revert.ts';
import type { ServerCalls } from './server-calls.ts';
import { namespaceOf, serverCalls } from './server-calls.ts';
import type { ServerSource } from './server-source.ts';
import { serverSource } from './server-source.ts';

export type ServerState = McpServer['status']['status'];

// A server with a call, a problem, or a connection in progress.
export type UsedServer = {
  readonly name: string;
  readonly state: ServerState;
  // The text that tells why the server has a problem. It is undefined when the server has no such text.
  readonly error: string | undefined;
  readonly calls: ServerCalls;
};

// A server that is not used. It is connected or disabled, because each other state makes a server a used server.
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
  readonly used: ReadonlyArray<UsedServer>;
  // The servers that are not used, from A to Z.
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

const hasProblem = ({ state }: UsedServer): boolean => state === 'needs_auth' || state === 'failed';

const isUsed = (server: UsedServer): boolean =>
  server.calls.count > 0 || hasProblem(server) || server.state === 'pending';

function groupOf(server: UsedServer): number {
  if (hasProblem(server)) {
    return 0;
  }
  return server.calls.progress === undefined ? 2 : 1;
}

// Joins the server list of opencode with the calls in the messages that opencode holds for the current session.
export function readServerList(session: SessionData): ServerList {
  const servers = session.mcpServers();
  const calls = serverCalls(servers ?? [], [
    {
      messages: beforeRevert(session.messages(), session.revertedFrom()),
      running: session.running(),
    },
  ]);
  const all = (servers ?? []).map(({ name, status }): UsedServer => ({
    name,
    state: status.status,
    error: errorOf(status),
    calls: calls.get(name) ?? NO_CALLS,
  }));
  const used = all
    .filter(isUsed)
    .toSorted((a, b) => groupOf(a) - groupOf(b) || a.name.localeCompare(b.name));
  const paths = session.mcpConfigPaths();
  const folders = { config: session.folders().config, session: session.directory() };
  const toolCounts = session.toolCounts();
  const others = all
    .filter((server) => !isUsed(server))
    .map(({ name, state }): OtherServer => ({
      name,
      state,
      source: serverSource(paths?.get(name), folders),
      // The server part gives no entry for a namespace with no tool.
      toolCount: toolCounts && (toolCounts.get(namespaceOf(name)) ?? 0),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return {
    used,
    others,
    connected: (servers ?? []).filter(({ status }) => status.status === 'connected').length,
    total: servers?.length,
  };
}
