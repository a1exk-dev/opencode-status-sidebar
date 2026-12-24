import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import type { McpServer, SessionMessage } from '../src/host.ts';
import { CONNECTING, FAILED, FIRST, SECOND, SIGN_IN, STILL } from './glyphs.ts';
import { executeCall, executed, ownCall, row } from './mcp-calls.ts';
import { callReply } from './messages.ts';
import { openMcp, server, servers, WIDTH } from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { theme } from './render.ts';

const FRAME_MS = 100;

const TITLE = '▶\uFE0E MCP:';
// Gives the folded title row, with the items at the right edge. Each glyph has 1 column, and the title has 6 columns.
const folded = (items: string, width = WIDTH): string =>
  TITLE + ' '.repeat(width - 6 - Array.from(items).length) + items;

// Draws the Sidebar and folds `MCP`.
async function openFolded(setup: Parameters<typeof openMcp>[0]): Promise<Screen> {
  const screen = await openMcp(setup);
  await screen.frame();
  await screen.click(0, 0);
  return screen;
}

// A reply with a number of completed calls of one server.
const calls = (id: string, name: string, count: number): SessionMessage =>
  executed(id, ...Array.from({ length: count }, () => `${name}.read`));

const running = (id: string, name: string): SessionMessage =>
  callReply(id, ownCall(`${name}_read`, 'running'));

const EACH_STATE: ReadonlyArray<McpServer> = [
  server('context7', 'pending'),
  server('github'),
  server('grafana', 'needs_auth'),
  server('linear'),
  server('postgres', 'failed'),
  server('sentry', 'disabled'),
];

// 22 calls. The servers `postgres` and `sentry` show the text of their state in the body, not their count.
const EACH_CALL: ReadonlyArray<SessionMessage> = [
  calls('msg_1', 'github', 12),
  calls('msg_2', 'postgres', 5),
  calls('msg_3', 'sentry', 4),
  running('msg_4', 'github'),
];

test('shows the running servers, the problems, and the count of all calls with their colors', async () => {
  const screen = await openFolded({ messages: () => EACH_CALL, list: () => EACH_STATE });
  expect(await screen.frame()).toEqual([
    folded(`${STILL}  1  ${FAILED}  1  ${SIGN_IN}  1  ${CONNECTING}  1  ×22`),
  ]);
  const { feedback, muted } = theme.text;
  const warning = feedback.warning.base;
  const error = feedback.error.base;
  expect([10, 13, 16, 19, 22, 25, 28, 31, 34, 36].map((column) => screen.fg(0, column))).toEqual([
    warning,
    warning,
    error,
    error,
    warning,
    warning,
    warning,
    warning,
    muted,
    muted,
  ]);
  screen.destroy();
});

// The title and the space after it have 7 columns. The items need 27 columns with the full gaps.
test.each([
  ['the full gaps', 34, `${STILL}  1  ${FAILED}  1  ${SIGN_IN}  1  ${CONNECTING}  1  ×22`],
  ['the shorter gaps', 33, `${STILL} 1 ${FAILED} 1 ${SIGN_IN} 1 ${CONNECTING} 1 ×22`],
])('fits the items with %s', async (_case, width, items) => {
  const screen = await openFolded({ messages: () => EACH_CALL, list: () => EACH_STATE, width });
  expect(await screen.frame()).toEqual([folded(items, width)]);
  screen.destroy();
});

test('counts a server with a call that runs only in the first item, for each state', async () => {
  const [ended, setEnded] = createSignal(false);
  const names = ['context7', 'github', 'grafana', 'postgres', 'sentry'];
  const screen = await openFolded({
    messages: () => names.map((name) => (ended() ? calls(name, name, 1) : running(name, name))),
    list: () => EACH_STATE,
  });
  expect(await screen.frame()).toEqual([folded(`${STILL}  5  ×5`)]);
  setEnded(true);
  expect(await screen.frame()).toEqual([
    folded(`${FAILED}  1  ${SIGN_IN}  1  ${CONNECTING}  1  ×5`),
  ]);
  screen.destroy();
});

test('counts 1 server with 2 calls that run 1 time, and the 2 calls in the count of all calls', async () => {
  const screen = await openFolded({
    messages: () => [
      callReply(
        'msg_1',
        executeCall([row('github.read', 'running'), row('github.search', 'running')], 'running'),
      ),
    ],
    list: () => servers('github'),
  });
  expect(await screen.frame()).toEqual([folded(`${STILL}  1  ×2`)]);
  screen.destroy();
});

test('shows no count of calls for servers with a problem and no call', async () => {
  const screen = await openFolded({
    list: () => [server('grafana', 'failed'), server('postgres', 'failed'), server('github')],
  });
  expect(await screen.frame()).toEqual([folded(`${FAILED}  2`)]);
  screen.destroy();
});

test.each([
  ['servers with no call', servers('github', 'linear')],
  ['an empty server list', []],
  ['no server list', undefined],
])('is empty at the right with %s', async (_case, list) => {
  const screen = await openFolded({ list: () => list });
  expect(await screen.frame()).toEqual([TITLE]);
  screen.destroy();
});

// The title row with 2 servers with a call that runs, and 1 server in each of 2 states.
const withRunning = (mark: string): string =>
  folded(`${mark}  2  ${SIGN_IN}  1  ${CONNECTING}  1  ×2`);

test('moves the first mark while the session runs, and then stands still', async () => {
  const [status, setStatus] = createSignal<'idle' | 'running'>('running');
  const screen = await openFolded({
    messages: () => [running('msg_1', 'github'), running('msg_2', 'postgres')],
    statuses: () => ({ ses_1: status() }),
    list: () => EACH_STATE,
  });
  expect(await screen.frame()).toEqual([withRunning(FIRST)]);
  await screen.advance(FRAME_MS);
  expect(await screen.frame()).toEqual([withRunning(SECOND)]);
  setStatus('idle');
  expect(await screen.frame()).toEqual([withRunning(STILL)]);
  expect(await screen.advance(5 * FRAME_MS)).toBe(0);
  screen.destroy();
});

test('stands still in a running session when the animations are off', async () => {
  const screen = await openFolded({
    messages: () => [running('msg_1', 'github')],
    statuses: () => ({ ses_1: 'running' }),
    commands: () => [
      { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
    ],
    list: () => servers('github'),
  });
  expect(await screen.frame()).toEqual([folded(`${STILL}  1  ×1`)]);
  expect(await screen.advance(5 * FRAME_MS)).toBe(0);
  screen.destroy();
});
