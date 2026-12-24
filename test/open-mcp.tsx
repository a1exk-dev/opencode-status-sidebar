import type { ConfigEntry, McpServer, SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

export const APP = '/srv/app';
export const WIDTH = 37;
export const PROJECT_CONFIG = `${APP}/opencode.json`;

type State = McpServer['status']['status'];

// An MCP server of the server list. Like the host, only `failed` and `needs_auth` have an error text.
export const server = (
  name: string,
  state: State = 'connected',
  error = 'Connection closed',
): McpServer => ({
  name,
  status:
    state === 'failed' || state === 'needs_auth' ? { status: state, error } : { status: state },
});

export const servers = (...names: ReadonlyArray<string>): ReadonlyArray<McpServer> =>
  names.map((name) => server(name));

// The expanded title row of `MCP`.
export const title = (numbers = ''): string => `▼ MCP:${numbers.padStart(WIDTH - 6)}`.trimEnd();

// A row of a server. The sign is `+` for a folded server with a call or an error text, `−` for an open server, and empty for
// each other server.
export const serverRow = (
  glyph: string,
  name: string,
  detail: string,
  sign: '+' | '−' | '' = '+',
): string => `  ${glyph}  ${name.padEnd(WIDTH - 8 - detail.length)}${detail}  ${sign}`.trimEnd();

// A row below an open server: a tool with its details, or 1 row of the error text.
export const innerRow = (name: string, detail = ''): string =>
  `     ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`.trimEnd();

// The row that opens the list of the servers that are not used, below a blank row.
export const notUsedRow = (count: number, sign: '+' | '−' = '+'): string =>
  `  ${`${count} not used`.padEnd(WIDTH - 3)}${sign}`;

// A server that is not used. The text at its right goes to the right edge.
export const otherRow = (glyph: string, name: string, detail = ''): string =>
  `  ${glyph}  ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`.trimEnd();

// A config document with the servers.
export const config = (path: string | undefined, ...names: ReadonlyArray<string>): ConfigEntry => ({
  ...(path !== undefined && { path }),
  info: { mcp: { servers: Object.fromEntries(names.map((name) => [name, {}])) } },
});

export const MORE = `${' '.repeat(WIDTH - 6)}↓ more`;
export const LESS = `${' '.repeat(WIDTH - 6)}↑ less`;
export const NO_CALLS = '  no calls yet';

export type FakeHost = ReturnType<typeof fakeHost>;
export type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

type Setup = Pick<FakeHostInput, 'commands' | 'statuses' | 'syncMcpServers'> & {
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  // The server list of the session folder.
  readonly list?: () => ReadonlyArray<McpServer> | undefined;
  // The first reverted message of the session.
  readonly revert?: () => string | undefined;
  // The columns of the Sidebar.
  readonly width?: number;
};

// Draws the Sidebar of the fake host and gives the rows of `MCP`.
export const drawMcp = async (
  fake: FakeHost,
  { sessionID, width = WIDTH }: { readonly sessionID?: () => string; readonly width?: number } = {},
): Promise<Screen> =>
  onlyPlugin(
    await openSidebar(fake, fakeGit().git, { width, ...(sessionID && { sessionID }) }),
    'MCP',
  );

// Clicks the row of the servers that are not used. Above it is 1 row: a server or the text for no call.
export const clickNotUsed = async (screen: Screen): Promise<void> => {
  await screen.click(8, 4);
};

// The rows of the servers that are not used, below their row. Above it is 1 row, as for `clickNotUsed`.
export const others = async (screen: Screen): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).slice(5);

// Draws the Sidebar for the session `ses_1` and gives the rows of `MCP`.
export async function openMcp({
  messages = () => [],
  list = () => undefined,
  revert = () => undefined,
  width = WIDTH,
  ...rest
}: Setup = {}): Promise<Screen & Pick<FakeHost, 'toasts'>> {
  const fake = fakeHost({
    ...rest,
    sessions: () => ({ ses_1: APP }),
    messages: () => ({ ses_1: messages() }),
    mcpServers: () => ({ [APP]: list() }),
    reverts: () => ({ ses_1: revert() }),
  });
  return { ...(await drawMcp(fake, { width })), toasts: fake.toasts };
}
