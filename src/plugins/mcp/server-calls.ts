import type { McpServer, SessionMessage, ToolCall } from '../../host.ts';
import { isText } from '../../is-text.ts';
import type { CountedSession } from '../counted-sessions.ts';

// The tool that runs a script of the model. By default, the model calls the MCP tools only in such a script.
const EXECUTE_TOOL = 'execute';

// The mark of a server with a call that runs. `in-progress-still` is a call that runs while opencode does not work in the session
// of the call.
export type Progress = 'in-progress' | 'in-progress-still';

// The calls of one MCP server.
export type ServerCalls = {
  // The number of calls in each state, also the calls that run.
  readonly count: number;
  // It is undefined when no call runs.
  readonly progress: Progress | undefined;
};

// One call of a tool of an MCP server.
type McpCall = { readonly server: string; readonly running: boolean };

// The name of each server, by its namespace. opencode gives no data that tells apart 2 servers with the same namespace, so the
// calls count for the first of them.
type Servers = ReadonlyMap<string, string>;

// opencode makes the same replacement for the names of the tools.
const namespaceOf = (server: string): string => server.replaceAll(/[^a-zA-Z0-9_-]/g, '_');

function byNamespace(servers: ReadonlyArray<McpServer>): Servers {
  const names = new Map<string, string>();
  for (const { name } of servers) {
    const namespace = namespaceOf(name);
    if (!names.has(namespace)) {
      names.set(namespace, name);
    }
  }
  return names;
}

// The server of a row in an `execute` call: `<namespace>.<tool>`. A tool name can also have a dot.
function serverOfRow(tool: string, servers: Servers): string | undefined {
  const [, namespace] = /^([^.]+)\../s.exec(tool) ?? [];
  return namespace === undefined ? undefined : servers.get(namespace);
}

// The server of a call of its own: `<namespace>_<tool>`. The namespace and the tool name can also have a `_`, so more than 1
// server can match. The longest namespace is then the best guess.
function serverOfName(name: string, servers: Servers): string | undefined {
  const [longest] = Array.from(servers.keys())
    .filter((namespace) => name.startsWith(`${namespace}_`) && name.length > namespace.length + 1)
    .toSorted((a, b) => b.length - a.length);
  return longest === undefined ? undefined : servers.get(longest);
}

// The rows of an `execute` call. The server gives the metadata, so each value can have any type.
function rowsOf(
  toolCalls: unknown,
): ReadonlyArray<{ readonly tool: string; readonly status: unknown }> {
  const rows: ReadonlyArray<unknown> = Array.isArray(toolCalls) ? toolCalls : [];
  return rows.flatMap((row) =>
    typeof row === 'object' && row !== null && 'tool' in row && isText(row.tool)
      ? [{ tool: row.tool, status: 'status' in row ? row.status : undefined }]
      : [],
  );
}

function callsInPart({ name, state }: ToolCall, servers: Servers): ReadonlyArray<McpCall> {
  if (state.status === 'streaming') {
    return [];
  }
  const running = state.status === 'running';
  if (name !== EXECUTE_TOOL) {
    const server = serverOfName(name, servers);
    return server === undefined ? [] : [{ server, running }];
  }
  return rowsOf(state.metadata?.['toolCalls']).flatMap((row) => {
    const server = serverOfRow(row.tool, servers);
    // A failed or interrupted `execute` call keeps its last rows, so a row can stay `running` after the call ends.
    return server === undefined ? [] : [{ server, running: running && row.status === 'running' }];
  });
}

const callsInMessage = (message: SessionMessage, servers: Servers): ReadonlyArray<McpCall> =>
  message.type === 'assistant'
    ? message.content.flatMap((part) => (part.type === 'tool' ? callsInPart(part, servers) : []))
    : [];

function progressOf(
  calls: ReadonlyArray<McpCall & { readonly works: boolean }>,
): Progress | undefined {
  const running = calls.filter((call) => call.running);
  if (running.length === 0) {
    return undefined;
  }
  return running.some(({ works }) => works) ? 'in-progress' : 'in-progress-still';
}

// The calls of the MCP servers in the counted sessions, by server name. A server with no call is not in the result. A call that
// matches no server does not count, for example a call of a built-in tool.
export function serverCalls(
  servers: ReadonlyArray<McpServer>,
  sessions: ReadonlyArray<Pick<CountedSession, 'messages' | 'running'>>,
): ReadonlyMap<string, ServerCalls> {
  const names = byNamespace(servers);
  const calls = sessions.flatMap(({ messages, running }) =>
    messages
      .flatMap((message) => callsInMessage(message, names))
      .map((call) => ({ ...call, works: running })),
  );
  return new Map(
    Array.from(
      Map.groupBy(calls, ({ server }) => server),
      ([server, own]) => [server, { count: own.length, progress: progressOf(own) }],
    ),
  );
}
