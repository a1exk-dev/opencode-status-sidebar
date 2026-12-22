import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import type { McpServer, ToolCall } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { CONNECTED, CONNECTING, FAILED, FIRST, SIGN_IN } from './glyphs.ts';
import { executeCall, executed, failedCall, ownCall, row } from './mcp-calls.ts';
import { callReply } from './messages.ts';
import {
  APP,
  innerRow,
  LESS,
  MORE,
  openMcp,
  server,
  serverRow,
  servers,
  WIDTH,
} from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

// The rows below the title row and its blank row. Row 0 is row 2 of the screen.
const body = async (screen: Screen): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).slice(2);

test('opens a server with a left click, and folds it with the next click', async () => {
  const screen = await openMcp({
    messages: () => [
      callReply('msg_1', executeCall([row('playwright.navigate'), row('playwright.click')])),
      callReply(
        'msg_2',
        executeCall([
          row('playwright.navigate'),
          row('playwright.navigate'),
          row('playwright.click', 'error'),
        ]),
      ),
    ],
    list: () => servers('playwright'),
  });
  const folded = [serverRow(CONNECTED, 'playwright', '×5')];
  expect(await body(screen)).toEqual(folded);
  await screen.click(8, 2, 2);
  expect(await body(screen)).toEqual(folded);
  await screen.click(8, 2);
  const open = [
    serverRow(CONNECTED, 'playwright', '×5', '−'),
    innerRow('click', '1 failed  ×2'),
    innerRow('navigate', '×3'),
  ];
  expect(await body(screen)).toEqual(open);
  const { muted, feedback } = theme.text;
  expect([
    screen.fg(2, 36),
    screen.fg(3, 5),
    screen.fg(3, 25),
    screen.fg(3, 35),
    screen.fg(4, 5),
  ]).toEqual([muted, muted, feedback.error.base, muted, muted]);
  // A second click at the same position selects a word in OpenTUI.
  await screen.click(8, 2);
  expect(await body(screen)).toEqual(folded);
  expect(screen.selected()).toBe('');
  screen.destroy();
});

test('does nothing after a click on a server with no call and no error text', async () => {
  const screen = await openMcp({
    list: () => [server('github', 'pending'), server('linear', 'failed', '')],
  });
  const rows = [
    serverRow(FAILED, 'linear', 'failed', ''),
    serverRow(CONNECTING, 'github', 'connecting', ''),
  ];
  expect(await body(screen)).toEqual(rows);
  await screen.click(8, 2);
  await screen.click(8, 3);
  expect(await body(screen)).toEqual(rows);
  screen.destroy();
});

test('shows the full error text before the tools, and does nothing after a click on these rows', async () => {
  const path = '/srv/a-very-long-folder-name/with-a-server';
  const screen = await openMcp({
    messages: () => [executed('msg_1', 'postgres.query')],
    list: () => [
      server('grafana', 'needs_auth', 'Unauthorized'),
      server('postgres', 'failed', `Connection closed: the server process exited ${path}\n`),
    ],
  });
  await screen.frame();
  await screen.click(8, 3);
  await screen.click(8, 2);
  const rows = await body(screen);
  expect(rows.slice(0, 5)).toEqual([
    serverRow(SIGN_IN, 'grafana', 'sign in', '−'),
    innerRow('Unauthorized'),
    serverRow(FAILED, 'postgres', 'failed', '−'),
    innerRow('Connection closed: the server'),
    // A path that is longer than the row breaks at the last column.
    expect.stringMatching(/^ {5}process exited/),
  ]);
  expect(rows.at(-1)).toBe(innerRow('query', '×1'));
  // The rows hold the full text. The break inside the path adds no text.
  const text = rows.slice(3, -1).map((line) => line.trim());
  expect(text).not.toContain('');
  expect(text.join('')).toContain(path);
  expect(screen.fg(3, 5)).toEqual(theme.text.muted);
  await screen.click(8, 3);
  await screen.click(8, rows.length + 1);
  expect(await body(screen)).toEqual(rows);
  screen.destroy();
});

test('stays open after a new call, a new state, and a new position', async () => {
  const [calls, setCalls] = createSignal<ReadonlyArray<ToolCall>>([
    executeCall([row('alpha.read'), row('beta.read')]),
  ]);
  const [list, setList] = createSignal<ReadonlyArray<McpServer>>(servers('alpha', 'beta'));
  const screen = await openMcp({
    messages: () => [callReply('msg_1', ...calls())],
    statuses: () => ({ ses_1: 'running' }),
    list,
  });
  await screen.frame();
  await screen.click(8, 3);
  setCalls([...calls(), ownCall('beta_write', 'running', 1)]);
  expect(await body(screen)).toEqual([
    serverRow(FIRST, 'beta', '×2', '−'),
    innerRow('write', '×1'),
    innerRow('read', '×1'),
    serverRow(CONNECTED, 'alpha', '×1'),
  ]);
  const { warning } = theme.text.feedback;
  expect([screen.fg(3, 5), screen.fg(4, 5)]).toEqual([warning.base, theme.text.muted]);
  setList([server('alpha', 'failed'), server('beta', 'disabled')]);
  // 2 servers are open at the same time.
  await screen.frame();
  await screen.click(8, 2);
  expect(await body(screen)).toEqual([
    serverRow(FAILED, 'alpha', 'failed', '−'),
    innerRow('Connection closed'),
    innerRow('read', '×1'),
    serverRow(FIRST, 'beta', 'off', '−'),
    innerRow('write', '×1'),
    innerRow('read', '×1'),
  ]);
  screen.destroy();
});

test('stays open after more servers with a call hide it for a time', async () => {
  const [status, setStatus] = createSignal<'running' | 'completed'>('completed');
  const others = ['a', 'b', 'c', 'd'];
  const screen = await openMcp({
    messages: () => [
      executed('msg_1', '0.read'),
      callReply('msg_2', ...others.map((name) => ownCall(`${name}_read`, status()))),
    ],
    list: () => servers('0', ...others),
  });
  await screen.frame();
  await screen.click(8, 2);
  setStatus('running');
  expect((await body(screen)).some((text) => text.includes('−'))).toBe(false);
  setStatus('completed');
  expect((await body(screen)).slice(0, 2)).toEqual([
    serverRow(CONNECTED, '0', '×1', '−'),
    innerRow('read', '×1'),
  ]);
  screen.destroy();
});

test('shows 1 row for each tool, with the newest call first', async () => {
  const [calls, setCalls] = createSignal<ReadonlyArray<ToolCall>>([
    // opencode replaces the special characters of a tool name in the 2 places, for example `get.file`.
    executeCall([row('github.search'), row('github.get_file')], 'completed', 20),
    // The part is after the `execute` part, but its call is older.
    ownCall('github_list', 'completed', 10),
  ]);
  const screen = await openMcp({
    messages: () => [callReply('msg_1', ...calls())],
    list: () => servers('github'),
  });
  await screen.frame();
  await screen.click(8, 2);
  expect((await body(screen)).slice(1)).toEqual([
    innerRow('get_file', '×1'),
    innerRow('search', '×1'),
    innerRow('list', '×1'),
  ]);
  setCalls([
    ...calls(),
    ownCall('github_get_file', 'completed', 30),
    ownCall('github_search', 'completed', 40),
  ]);
  expect((await body(screen)).slice(1)).toEqual([
    innerRow('search', '×2'),
    innerRow('get_file', '×2'),
    innerRow('list', '×1'),
  ]);
  screen.destroy();
});

const interrupted = '×1';
const failed = '1 failed  ×1';

test.each<[string, string, ToolCall]>([
  ['a failed row', failed, executeCall([row('github.search', 'error')], 'running')],
  [
    'a failed row of a failed execute call',
    failed,
    executeCall([row('github.search', 'error')], 'error'),
  ],
  ['an interrupted row', interrupted, executeCall([row('github.search', 'interrupted')])],
  [
    'a row that stays running',
    interrupted,
    executeCall([row('github.search', 'running')], 'error'),
  ],
  ['a row with an unknown status', interrupted, executeCall([row('github.search', 'new')])],
  ['a failed call of its own', failed, failedCall('github_search', 'unknown')],
  ['an interrupted call of its own', interrupted, failedCall('github_search', 'aborted')],
])('shows the count of %s', async (_case, detail, call) => {
  const screen = await openMcp({
    messages: () => [callReply('msg_1', call)],
    list: () => servers('github'),
  });
  await screen.frame();
  await screen.click(8, 2);
  expect(await body(screen)).toEqual([
    serverRow(CONNECTED, 'github', '×1', '−'),
    innerRow('search', detail),
  ]);
  expect(screen.fg(3, 5)).toEqual(theme.text.muted);
  screen.destroy();
});

// Gives a row with 1 call for each tool.
const calledRows = (...names: ReadonlyArray<string>): ReadonlyArray<string> =>
  names.map((name) => innerRow(name, '×1'));

test('shows the first 4 tools, and opens and closes the full list', async () => {
  const [tools, setTools] = createSignal(['d', 'c', 'b', 'a']);
  const screen = await openMcp({
    messages: () => [executed('msg_1', ...tools().map((tool) => `github.${tool}`))],
    list: () => servers('github'),
  });
  await screen.frame();
  await screen.click(8, 2);
  expect((await body(screen)).slice(1)).toEqual(calledRows('a', 'b', 'c', 'd'));
  setTools(['e', 'd', 'c', 'b', 'a']);
  const closed = [...calledRows('a', 'b', 'c', 'd'), MORE];
  expect((await body(screen)).slice(1)).toEqual(closed);
  await screen.click(33, 7);
  expect((await body(screen)).slice(1)).toEqual([...calledRows('a', 'b', 'c', 'd', 'e'), LESS]);
  // A new call does not close the full list.
  setTools(['f', 'e', 'd', 'c', 'b', 'a']);
  expect((await body(screen)).slice(1)).toEqual([
    ...calledRows('a', 'b', 'c', 'd', 'e', 'f'),
    LESS,
  ]);
  await screen.click(33, 9);
  expect((await body(screen)).slice(1)).toEqual(closed);
  screen.destroy();
});

test('keeps the full list of the tools open while more servers with a call hide the server', async () => {
  const [status, setStatus] = createSignal<'running' | 'completed'>('completed');
  const others = ['a', 'b', 'c', 'd'];
  const screen = await openMcp({
    messages: () => [
      executed('msg_1', '0.v', '0.w', '0.x', '0.y', '0.z'),
      callReply('msg_2', ...others.map((name) => ownCall(`${name}_read`, status()))),
    ],
    list: () => servers('0', ...others),
  });
  await screen.frame();
  await screen.click(8, 2);
  await screen.frame();
  await screen.click(33, 7);
  const full = [serverRow(CONNECTED, '0', '×5', '−'), ...calledRows('z', 'y', 'x', 'w', 'v'), LESS];
  expect((await body(screen)).slice(0, 7)).toEqual(full);
  setStatus('running');
  expect((await body(screen)).some((text) => text.includes('−'))).toBe(false);
  setStatus('completed');
  expect((await body(screen)).slice(0, 7)).toEqual(full);
  // The list starts closed again after the user folds the server.
  await screen.click(8, 2);
  await screen.frame();
  await screen.click(8, 2);
  expect((await body(screen)).slice(1, 6)).toEqual([...calledRows('z', 'y', 'x', 'w'), MORE]);
  screen.destroy();
});

test('folds each server after a change of the session tab', async () => {
  const [sessionID, setSessionID] = createSignal('ses_1');
  const fake = fakeHost({
    sessions: () => ({ ses_1: APP, ses_2: APP }),
    messages: () => ({
      ses_1: [executed('msg_1', 'github.search')],
      ses_2: [executed('msg_2', 'github.search')],
    }),
    mcpServers: () => ({ [APP]: servers('github') }),
  });
  const screen = onlyPlugin(
    await openSidebar(fake, fakeGit().git, { sessionID, width: WIDTH }),
    'MCP',
  );
  await screen.frame();
  await screen.click(8, 2);
  expect(await body(screen)).toHaveLength(2);
  const folded = [serverRow(CONNECTED, 'github', '×1')];
  setSessionID('ses_2');
  expect(await body(screen)).toEqual(folded);
  setSessionID('ses_1');
  expect(await body(screen)).toEqual(folded);
  screen.destroy();
});
