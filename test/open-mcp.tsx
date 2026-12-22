import type { McpServer, SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

export const APP = '/srv/app';
export const WIDTH = 37;

type State = McpServer['status']['status'];

// An MCP server of the server list. Like the host, only `failed` and `needs_auth` have an error text.
export const server = (name: string, state: State = 'connected'): McpServer => ({
  name,
  status:
    state === 'failed' || state === 'needs_auth'
      ? { status: state, error: 'Connection closed' }
      : { status: state },
});

export const servers = (...names: ReadonlyArray<string>): ReadonlyArray<McpServer> =>
  names.map((name) => server(name));

// The expanded title row of `MCP`.
export const title = (numbers = ''): string => `▼ MCP:${numbers.padStart(WIDTH - 6)}`.trimEnd();

// A row of a server with no sign. The 3 columns at its right edge are empty.
export const serverRow = (glyph: string, name: string, detail: string): string =>
  `  ${glyph}  ${name.padEnd(WIDTH - 8 - detail.length)}${detail}`.trimEnd();

// The row that opens the list of the servers that are not used, below a blank row.
export const notUsedRow = (count: number, sign: '+' | '−' = '+'): string =>
  `  ${`${count} not used`.padEnd(WIDTH - 3)}${sign}`;

export const MORE = `${' '.repeat(WIDTH - 6)}↓ more`;
export const LESS = `${' '.repeat(WIDTH - 6)}↑ less`;
export const NO_CALLS = '  no calls yet';

type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

type Setup = Pick<FakeHostInput, 'commands' | 'statuses' | 'syncMcpServers'> & {
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  // The server list of the session folder.
  readonly list?: () => ReadonlyArray<McpServer> | undefined;
  // The first reverted message of the session.
  readonly revert?: () => string | undefined;
};

// Draws the Sidebar for the session `ses_1` and gives the rows of `MCP`.
export async function openMcp({
  messages = () => [],
  list = () => undefined,
  revert = () => undefined,
  ...rest
}: Setup = {}): Promise<Screen & Pick<ReturnType<typeof fakeHost>, 'toasts'>> {
  const fake = fakeHost({
    ...rest,
    sessions: () => ({ ses_1: APP }),
    messages: () => ({ ses_1: messages() }),
    mcpServers: () => ({ [APP]: list() }),
    reverts: () => ({ ses_1: revert() }),
  });
  const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: WIDTH }), 'MCP');
  return { ...screen, toasts: fake.toasts };
}
