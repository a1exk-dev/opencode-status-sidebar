import type { McpServer, SessionMessage, ToolCall } from '../../host.ts';
import { executeRows } from '../../tool-calls.ts';
import type { CountedSession } from '../counted-sessions.ts';
import { agentAt } from '../counted-sessions.ts';

// The mark of a server with a call that runs. `in-progress-still` is a call that runs while opencode does not work in the session
// of the call.
export type Progress = 'in-progress' | 'in-progress-still';

// The calls of one tool of an MCP server.
export type ToolCalls = {
  readonly name: string;
  // The number of calls in each state, also the calls that run.
  readonly count: number;
  // The number of failed calls. An interrupted call is not a failed call.
  readonly failed: number;
  readonly running: boolean;
  // The agent name of the subagent with the first call. It is undefined when the current session also called the tool.
  readonly agent: string | undefined;
};

// The calls of one MCP server.
export type ServerCalls = {
  // The number of calls in each state, also the calls that run.
  readonly count: number;
  // It is undefined when no call runs.
  readonly progress: Progress | undefined;
  // The tool with the newest call is first.
  readonly tools: ReadonlyArray<ToolCalls>;
};

// A completed or interrupted call is `ended`.
type CallState = 'running' | 'failed' | 'ended';

// A tool of an MCP server.
type McpTool = { readonly server: string; readonly tool: string };

// One call of a tool of an MCP server.
type McpCall = McpTool & { readonly state: CallState; readonly created: number };

// A call with the session that it is from.
type SessionCall = McpCall & {
  // The agent name of the subagent that has the call. It is undefined for a call of the current session.
  readonly agent: string | undefined;
  // True while opencode works in the session of the call.
  readonly works: boolean;
};

type StartedState = Exclude<ToolCall['state'], { readonly status: 'streaming' }>;

// The name of each server, by its namespace. opencode gives no data that tells apart 2 servers with the same namespace, so the
// calls count for the first of them.
type Servers = ReadonlyMap<string, string>;

// opencode makes the same replacement in the name of each tool, for a row in an `execute` call and for a call of its own. A tool
// thus has the same name in the 2 places.
export const namespaceOf = (server: string): string => server.replaceAll(/[^a-zA-Z0-9_-]/g, '_');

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

// The tool with the name `tool` in a namespace. It is undefined when no server has the namespace.
function toolIn(namespace: string, tool: string, servers: Servers): McpTool | undefined {
  const server = servers.get(namespace);
  return server === undefined ? undefined : { server, tool };
}

// The tool of a row in an `execute` call: `<namespace>.<tool>`.
function toolOfRow(name: string, servers: Servers): McpTool | undefined {
  const [, namespace, tool] = /^([^.]+)\.(.+)/s.exec(name) ?? [];
  return namespace === undefined || tool === undefined
    ? undefined
    : toolIn(namespace, tool, servers);
}

// The tool of a call of its own: `<namespace>_<tool>`. The namespace and the tool name can also have a `_`, so more than 1
// server can match. The longest namespace is then the best guess.
function toolOfName(name: string, servers: Servers): McpTool | undefined {
  const [longest] = Array.from(servers.keys())
    .filter((namespace) => name.startsWith(`${namespace}_`) && name.length > namespace.length + 1)
    .toSorted((a, b) => b.length - a.length);
  return longest === undefined
    ? undefined
    : toolIn(longest, name.slice(longest.length + 1), servers);
}

// The state of a row in an `execute` call. A failed or interrupted `execute` call keeps its last rows, so a row can stay
// `running` after the call ends. opencode interrupted the call of such a row.
function rowState(status: string, executeRuns: boolean): CallState {
  if (status === 'error') {
    return 'failed';
  }
  return status === 'running' && executeRuns ? 'running' : 'ended';
}

// The state of a call of its own. opencode gives the type `aborted` to an interrupted call.
function ownState(state: StartedState): CallState {
  if (state.status === 'error') {
    return state.error?.type === 'aborted' ? 'ended' : 'failed';
  }
  return state.status === 'running' ? 'running' : 'ended';
}

function callsInPart(part: ToolCall, servers: Servers): ReadonlyArray<McpCall> {
  const { name, time, state } = part;
  if (state.status === 'streaming') {
    return [];
  }
  const { created } = time;
  const rows = executeRows(part);
  if (rows === undefined) {
    const tool = toolOfName(name, servers);
    return tool === undefined ? [] : [{ ...tool, state: ownState(state), created }];
  }
  return rows.flatMap((row) => {
    const tool = toolOfRow(row.tool, servers);
    return tool === undefined
      ? []
      : [{ ...tool, state: rowState(row.status, state.status === 'running'), created }];
  });
}

const callsInMessage = (message: SessionMessage, servers: Servers): ReadonlyArray<McpCall> =>
  message.type === 'assistant'
    ? message.content.flatMap((part) => (part.type === 'tool' ? callsInPart(part, servers) : []))
    : [];

const callsInSession = (
  { calls, messages, running }: CountedSession,
  servers: Servers,
): ReadonlyArray<SessionCall> =>
  messages
    .flatMap((message) => callsInMessage(message, servers))
    .map((call) => ({ ...call, agent: agentAt(calls, call.created), works: running }));

function progressOf(calls: ReadonlyArray<SessionCall>): Progress | undefined {
  const running = calls.filter(({ state }) => state === 'running');
  if (running.length === 0) {
    return undefined;
  }
  return running.some(({ works }) => works) ? 'in-progress' : 'in-progress-still';
}

// The agent of the oldest call, or undefined when the current session has 1 or more of the calls. A failed call is also a call.
const agentOf = (newestFirst: ReadonlyArray<SessionCall>): string | undefined =>
  newestFirst.some(({ agent }) => agent === undefined) ? undefined : newestFirst.at(-1)?.agent;

// The tools of the calls of one server. In one `execute` call, a later row is a newer call.
function toolsOf(calls: ReadonlyArray<SessionCall>): ReadonlyArray<ToolCalls> {
  const newestFirst = calls.toReversed().toSorted((a, b) => b.created - a.created);
  return Array.from(
    Map.groupBy(newestFirst, ({ tool }) => tool),
    ([name, own]) => ({
      name,
      count: own.length,
      failed: own.filter(({ state }) => state === 'failed').length,
      running: own.some(({ state }) => state === 'running'),
      agent: agentOf(own),
    }),
  );
}

// The calls of the MCP servers in the counted sessions, by server name. A server with no call is not in the result. A call that
// matches no server does not count, for example a call of a built-in tool.
export function serverCalls(
  servers: ReadonlyArray<McpServer>,
  sessions: ReadonlyArray<CountedSession>,
): ReadonlyMap<string, ServerCalls> {
  const names = byNamespace(servers);
  const calls = sessions.flatMap((session) => callsInSession(session, names));
  return new Map(
    Array.from(
      Map.groupBy(calls, ({ server }) => server),
      ([server, own]) => [
        server,
        { count: own.length, progress: progressOf(own), tools: toolsOf(own) },
      ],
    ),
  );
}
