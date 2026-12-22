import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import type { McpServer } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { CONNECTED, CONNECTING, FAILED, FIRST, OFF, SECOND, SIGN_IN, STILL } from './glyphs.ts';
import { heldBack } from './held-back.ts';
import { executeCall, executed, ownCall, row } from './mcp-calls.ts';
import { callReply } from './messages.ts';
import {
  APP,
  LESS,
  MORE,
  NO_CALLS,
  notUsedRow,
  openMcp,
  server,
  serverRow,
  servers,
  title,
  WIDTH,
} from './open-mcp.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

test('shows each state of a used server with its mark, its text, and its colors', async () => {
  const screen = await openMcp({
    messages: () => [executed('msg_1', 'github.search', 'github.get_file', 'sentry.issues')],
    list: () => [
      server('context7', 'pending'),
      server('github'),
      server('grafana', 'needs_auth'),
      server('linear'),
      server('postgres', 'failed'),
      server('sentry', 'disabled'),
    ],
  });
  await screen.frame();
  await screen.click(33, 6);
  expect((await screen.frame()).slice(0, 7)).toEqual([
    title('2/6'),
    '',
    serverRow(SIGN_IN, 'grafana', 'sign in'),
    serverRow(FAILED, 'postgres', 'failed'),
    serverRow(CONNECTING, 'context7', 'connecting'),
    serverRow(CONNECTED, 'github', '×2'),
    serverRow(OFF, 'sentry', 'off'),
  ]);
  const { base, muted, faint, feedback } = theme.text;
  const warning = feedback.warning.base;
  const colors = (row: number): ReadonlyArray<unknown> => [
    screen.fg(row, 2),
    screen.fg(row, 5),
    screen.fg(row, 33),
  ];
  expect(screen.fg(0, 36)).toEqual(muted);
  expect([2, 3, 4, 5, 6].map(colors)).toEqual([
    [warning, base, warning],
    [feedback.error.base, base, feedback.error.base],
    [warning, base, warning],
    [feedback.success.base, base, muted],
    [faint, base, faint],
  ]);
  screen.destroy();
});

test('shows a call that runs with the moving mark of the work, also for a server with a problem', async () => {
  const messages = [
    callReply('msg_1', executeCall([row('github.search', 'running')], 'running')),
    callReply('msg_2', ownCall('postgres_query', 'running')),
  ];
  const [status, setStatus] = createSignal<'idle' | 'running'>('running');
  const screen = await openMcp({
    messages: () => messages,
    statuses: () => ({ ses_1: status() }),
    list: () => [server('github'), server('postgres', 'failed')],
  });
  expect((await screen.frame()).slice(2)).toEqual([
    serverRow(FIRST, 'postgres', 'failed'),
    serverRow(FIRST, 'github', '×1'),
  ]);
  const { warning, error } = theme.text.feedback;
  expect([screen.fg(2, 2), screen.fg(2, 33), screen.fg(3, 2)]).toEqual([
    warning.base,
    error.base,
    warning.base,
  ]);
  await screen.advance(100);
  expect((await screen.frame())[3]).toBe(serverRow(SECOND, 'github', '×1'));
  setStatus('idle');
  expect((await screen.frame())[3]).toBe(serverRow(STILL, 'github', '×1'));
  expect(await screen.advance(500)).toBe(0);
  screen.destroy();
});

test('shows the still mark for a call that runs when the animations are off', async () => {
  const screen = await openMcp({
    commands: () => [
      { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
    ],
    messages: () => [callReply('msg_1', ownCall('github_search', 'running'))],
    statuses: () => ({ ses_1: 'running' }),
    list: () => servers('github'),
  });
  expect((await screen.frame())[2]).toBe(serverRow(STILL, 'github', '×1'));
  expect(await screen.advance(500)).toBe(0);
  screen.destroy();
});

test('moves a server when its call starts and when the call ends', async () => {
  const [status, setStatus] = createSignal<'running' | 'completed'>();
  const screen = await openMcp({
    messages: () => {
      const current = status();
      return [
        executed('msg_1', 'beta.read', 'alpha.read', 'delta.read', 'gamma.read'),
        ...(current === undefined
          ? []
          : [callReply('msg_2', ownCall('gamma_read', current), ownCall('delta_read', current))]),
      ];
    },
    statuses: () => ({ ses_1: 'running' }),
    list: () => [
      ...servers('gamma', 'delta', 'beta', 'alpha'),
      server('zulu', 'needs_auth'),
      server('yankee', 'failed'),
    ],
  });
  await screen.frame();
  await screen.click(33, 6);
  const names = async (): Promise<ReadonlyArray<string | undefined>> =>
    (await screen.frame()).slice(2, 8).map((text) => text.trim().split(/ +/)[1]);
  const quiet = ['yankee', 'zulu', 'alpha', 'beta', 'delta', 'gamma'];
  expect(await names()).toEqual(quiet);
  setStatus('running');
  expect(await names()).toEqual(['yankee', 'zulu', 'delta', 'gamma', 'alpha', 'beta']);
  setStatus('completed');
  expect(await names()).toEqual(quiet);
  screen.destroy();
});

// Gives a row with 1 call for each connected server.
const calledRows = (...names: ReadonlyArray<string>): ReadonlyArray<string> =>
  names.map((name) => serverRow(CONNECTED, name, '×1'));

test('shows the first 4 servers, and opens and closes the full list', async () => {
  const [names, setNames] = createSignal(['a', 'b', 'c', 'd']);
  const screen = await openMcp({
    messages: () => [executed('msg_1', ...names().map((name) => `${name}.read`))],
    list: () => servers(...names()),
  });
  expect((await screen.frame()).slice(2)).toEqual(calledRows('a', 'b', 'c', 'd'));
  setNames(['a', 'b', 'c', 'd', 'e']);
  const closed = [...calledRows('a', 'b', 'c', 'd'), MORE];
  expect((await screen.frame()).slice(2)).toEqual(closed);
  await screen.click(33, 6);
  expect((await screen.frame()).slice(2)).toEqual([...calledRows('a', 'b', 'c', 'd', 'e'), LESS]);
  await screen.click(33, 7);
  expect((await screen.frame()).slice(2)).toEqual(closed);
  screen.destroy();
});

test('cuts the end of a long name, and does nothing after a click on a server', async () => {
  const screen = await openMcp({
    list: () => [server('a-server-with-a-very-long-name', 'needs_auth')],
  });
  const rows = [title('0/1'), '', serverRow(SIGN_IN, 'a-server-with-a-very…', 'sign in')];
  expect(await screen.frame()).toEqual(rows);
  await screen.click(8, 2);
  expect(await screen.frame()).toEqual(rows);
  screen.destroy();
});

test.each([
  ['servers with no call', servers('github', 'linear'), '2/2', 'no calls yet', ['', notUsedRow(2)]],
  ['an empty server list', [], '', 'no MCP servers', []],
  ['no server list', undefined, '', 'no calls yet', []],
])('shows a text for %s', async (_case, list, numbers, text, others) => {
  const screen = await openMcp({ list: () => list });
  expect(await screen.frame()).toEqual([title(numbers), '', `  ${text}`, ...others]);
  expect(screen.fg(2, 2)).toEqual(theme.text.muted);
  await screen.click(0, 0);
  expect(await screen.frame()).toEqual(['▶\uFE0E MCP:']);
  screen.destroy();
});

test('asks for an absent server list 1 time, and shows the list when it arrives and changes', async () => {
  const requests = heldBack<unknown, void>('The server does not answer.');
  const [list, setList] = createSignal<ReadonlyArray<McpServer>>();
  const [messages, setMessages] = createSignal([executed('msg_1', 'github.search')]);
  const screen = await openMcp({ messages, list, syncMcpServers: requests.send });
  expect(await screen.frame()).toEqual([title(), '', NO_CALLS]);
  setMessages([executed('msg_1', 'github.search'), executed('msg_2', 'github.search')]);
  await screen.frame();
  expect(requests.inputs).toEqual([{ directory: APP, workspaceID: undefined }]);
  setList([server('github', 'pending'), server('linear')]);
  requests.answer(0, () => undefined);
  expect(await screen.frame()).toEqual([
    title('1/2'),
    '',
    serverRow(CONNECTING, 'github', 'connecting'),
    '',
    notUsedRow(1),
  ]);
  setList(servers('github', 'linear'));
  expect(await screen.frame()).toEqual([
    title('2/2'),
    '',
    serverRow(CONNECTED, 'github', '×2'),
    '',
    notUsedRow(1),
  ]);
  expect(requests.inputs).toHaveLength(1);
  screen.destroy();
});

test('shows no toast after a failed request for the server list', async () => {
  const requests = heldBack<unknown, void>('The server does not answer.');
  const screen = await openMcp({
    messages: () => [executed('msg_1', 'github.search')],
    syncMcpServers: requests.send,
  });
  await screen.frame();
  requests.fail(0);
  expect(await screen.frame()).toEqual([title(), '', NO_CALLS]);
  expect(requests.inputs).toHaveLength(1);
  expect(screen.toasts).toEqual([]);
  screen.destroy();
});

test('hides the calls after a revert, and shows them again after the cancel', async () => {
  const [revert, setRevert] = createSignal<string>();
  const screen = await openMcp({
    messages: () => [
      executed('msg_1', 'github.search'),
      executed('msg_2', 'github.search', 'linear.read'),
    ],
    list: () => servers('github', 'linear'),
    revert,
  });
  const all = [
    title('2/2'),
    '',
    serverRow(CONNECTED, 'github', '×2'),
    serverRow(CONNECTED, 'linear', '×1'),
  ];
  expect(await screen.frame()).toEqual(all);
  setRevert('msg_2');
  expect(await screen.frame()).toEqual([
    title('2/2'),
    '',
    serverRow(CONNECTED, 'github', '×1'),
    '',
    notUsedRow(1),
  ]);
  setRevert(undefined);
  expect(await screen.frame()).toEqual(all);
  screen.destroy();
});

test('shows the calls of the new session with a closed list after a change of the tab', async () => {
  const [sessionID, setSessionID] = createSignal('ses_1');
  const names = ['a', 'b', 'c', 'd', 'e'];
  const tools = names.map((name) => `${name}.read`);
  const fake = fakeHost({
    sessions: () => ({ ses_1: APP, ses_2: APP }),
    messages: () => ({
      ses_1: [executed('msg_1', ...tools)],
      ses_2: [executed('msg_2', ...tools, 'a.read')],
    }),
    mcpServers: () => ({ [APP]: servers(...names) }),
  });
  const screen = onlyPlugin(
    await openSidebar(fake, fakeGit().git, { sessionID, width: WIDTH }),
    'MCP',
  );
  await screen.frame();
  await screen.click(33, 6);
  expect((await screen.frame()).at(-1)).toBe(LESS);
  setSessionID('ses_2');
  const rows = await screen.frame();
  expect([rows[2], rows.at(-1)]).toEqual([serverRow(CONNECTED, 'a', '×2'), MORE]);
  screen.destroy();
});

test.each(['replace', 'append'])(
  'shows expanded and directly after Skills with sidebarMode %o',
  async (sidebarMode) => {
    const fake = fakeHost({ options: { sidebarMode } });
    const screen = await openSidebar(fake, fakeGit().git, { width: WIDTH });
    expect((await screen.frame()).slice(22)).toEqual([
      '  no skills used yet',
      '',
      '─'.repeat(WIDTH),
      title(),
      '',
      NO_CALLS,
    ]);
    screen.destroy();
  },
);
