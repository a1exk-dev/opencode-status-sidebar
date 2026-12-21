// PROTOTYPE. Fake MCP servers. The state and the error come from `data.location.mcp.server.list`,
// the source from `client.config.get`, the calls from the message parts, and the tool count from a server part.
export const STATES = ['failed', 'needs_auth', 'pending', 'connected', 'disabled'] as const;
export type State = (typeof STATES)[number];
export type Server = {
  readonly name: string;
  readonly source: 'user' | 'project';
  readonly state: State;
  readonly error?: string;
  readonly tools: number;
  // The tool calls of this session that ended.
  readonly calls: number;
  // The ended calls, oldest first.
  readonly log: ReadonlyArray<{ readonly tool: string; readonly failed: boolean; readonly by: string }>;
  // The names of the tools that run now.
  readonly busy: ReadonlyArray<string>;
};
const TOOLS: Record<string, ReadonlyArray<string>> = {
  context7: ['resolve_library_id', 'query_docs'],
  github: ['search_issues', 'get_file_contents'],
  playwright: ['browser_navigate', 'browser_click', 'browser_snapshot', 'browser_type', 'browser_take_screenshot', 'browser_wait_for'],
};
// The third call of playwright failed. Only the subagent `explore` called `search_issues`.
const log = (name: string, calls: number): Server['log'] => Array.from({ length: calls }, (_, index) => ({ tool: (TOOLS[name] ?? ['run'])[index % (TOOLS[name] ?? ['run']).length]!, failed: name === 'playwright' && index === 2, by: name === 'github' && index % 2 === 0 ? 'explore' : 'main' }));
const make = (name: string, source: Server['source'], state: State, tools: number, calls = 0, more: Partial<Server> = {}): Server => ({ name, source, state, tools, calls, log: log(name, calls), busy: [], ...more });
const BOOM = 'Connection closed: MCP server process exited with code 3: boom on start';
const GOOD = [
  make('context7', 'user', 'connected', 2, 6),
  make('github', 'user', 'connected', 41, 3),
  make('linear', 'project', 'connected', 23),
  make('playwright', 'user', 'connected', 21, 12),
];
const MIXED = [
  ...GOOD.slice(0, 2),
  make('grafana', 'project', 'needs_auth', 0, 0, { error: 'Unauthorized' }),
  ...GOOD.slice(2),
  make('postgres', 'project', 'failed', 0, 0, { error: BOOM }),
  make('sentry', 'user', 'disabled', 0),
  make('slack', 'user', 'disabled', 0),
];
const busy = (servers: ReadonlyArray<Server>, name: string, ...tools: string[]) => servers.map((server) => (server.name === name ? { ...server, busy: tools } : server));
const LISTS: ReadonlyArray<{ readonly name: string; readonly list: (now: number) => ReadonlyArray<Server> }> = [
  { name: 'all 5 states', list: () => busy(MIXED, 'context7', 'resolve_library_id').map((server) => (server.name === 'linear' ? { ...server, state: 'pending' as const, tools: 0 } : server)) },
  { name: '4 connected', list: () => GOOD },
  { name: '2 calls at one time', list: () => busy(busy(MIXED, 'context7', 'resolve_library_id', 'query_docs'), 'playwright', 'browser_take_screenshot') },
  { name: 'live, in a loop', list: (now) => {
    const step = Math.floor(now / 1000) % 16;
    if (step < 2) return MIXED.map((server) => (server.state === 'disabled' ? server : { ...server, state: 'pending' as const, error: undefined, calls: 0, log: [] }));
    if (step > 3 && step < 7) return busy(MIXED, 'context7', 'resolve_library_id');
    if (step > 7 && step < 12) return busy(busy(MIXED, 'playwright', 'browser_navigate'), 'github', 'search_issues');
    return MIXED;
  } },
  { name: 'no call yet', list: () => MIXED.map((server) => ({ ...server, calls: 0, log: [] })) },
  { name: '1 server', list: () => GOOD.slice(0, 1) },
  { name: '14 servers', list: () => [...MIXED, ...['aws', 'figma', 'notion', 'redis', 'stripe', 'vercel'].map((name, index) => make(name, 'user', 'connected', 5 + index * 4))].toSorted((a, b) => a.name.localeCompare(b.name)) },
  { name: 'long names', list: () => MIXED.map((server) => ({ ...server, name: `${server.name}-server-for-the-whole-company` })) },
  { name: 'all disabled', list: () => GOOD.map((server) => ({ ...server, state: 'disabled' as const, calls: 0, log: [] })) },
  { name: 'no server', list: () => [] },
];
export const NAMES = LISTS.map((item) => item.name);
export const list = (index: number, now: number): ReadonlyArray<Server> => LISTS[index]!.list(now);
