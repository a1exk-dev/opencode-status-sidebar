import { createSignal } from 'solid-js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { ToolCountsAnswer } from '../src/rpc.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { CONNECTED, OFF } from './glyphs.ts';
import { heldBack } from './held-back.ts';
import { APP, config, otherRow, server, servers, WIDTH } from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { stubOpencodeEnv } from './opencode-env.ts';
import { theme } from './render.ts';

type FakeHost = ReturnType<typeof fakeHost>;
type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;
type Opened = { readonly screen: Screen; readonly fake: FakeHost };

const PROJECT_CONFIG = `${APP}/opencode.json`;
const SITE = '/srv/site';

// Draws the servers `github` and `linear`, with the source `project` for `github`. The list of the servers is closed.
async function open(rest: FakeHostInput, sessionID: () => string = () => 'ses_1'): Promise<Opened> {
  const fake = fakeHost({
    mcpServers: () => ({ [APP]: servers('github', 'linear') }),
    readConfig: () => Promise.resolve([config(PROJECT_CONFIG, 'github')]),
    ...rest,
  });
  const screen = onlyPlugin(
    await openSidebar(fake, fakeGit().git, { width: WIDTH, sessionID }),
    'MCP',
  );
  await screen.frame();
  return { screen, fake };
}

const clickList = async (screen: Screen): Promise<void> => {
  await screen.click(8, 4);
};

async function openList(rest: FakeHostInput): Promise<Opened> {
  const opened = await open(rest);
  await clickList(opened.screen);
  return opened;
}

// The rows of the servers that are not used, below their row.
const others = async (screen: Screen): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).slice(5);

const heldBackCounts = (): ReturnType<typeof heldBack<string, ToolCountsAnswer>> =>
  heldBack<string, ToolCountsAnswer>('RPC is unavailable');

const ONLY_SOURCES = [otherRow(CONNECTED, 'github', 'project'), otherRow(CONNECTED, 'linear')];

const withCounts = (github: string, linear: string): ReadonlyArray<string> => [
  otherRow(CONNECTED, 'github', `project · ${github}`),
  otherRow(CONNECTED, 'linear', linear),
];

stubOpencodeEnv();

afterEach(() => {
  vi.useRealTimers();
});

describe('the tool count of a server that is not used', () => {
  test('shows after the source, and alone when the source is not known', async () => {
    const { screen } = await openList({
      mcpServers: () => ({
        [APP]: [...servers('github', 'linear', 'my docs', 'empty'), server('sentry', 'disabled')],
      }),
      readConfig: () => Promise.resolve([config(PROJECT_CONFIG, 'github', 'my docs', 'sentry')]),
      askToolCounts: () =>
        Promise.resolve({ counts: { github: 23, linear: 4, my_docs: 1, sentry: 9, browser: 7 } }),
    });
    expect(await others(screen)).toEqual([
      otherRow(CONNECTED, 'empty', '0 tools'),
      otherRow(CONNECTED, 'github', 'project · 23 tools'),
      otherRow(CONNECTED, 'linear', '4 tools'),
      otherRow(CONNECTED, 'my docs', 'project · 1 tool'),
      otherRow(OFF, 'sentry', 'project · off'),
    ]);
    const { muted } = theme.text;
    expect([19, 27, 29, 36].map((column) => screen.fg(6, column))).toEqual([
      muted,
      muted,
      muted,
      muted,
    ]);
    screen.destroy();
  });

  test('shows when the answer arrives', async () => {
    const calls = heldBackCounts();
    const { screen, fake } = await openList({ askToolCounts: calls.send });
    expect(await others(screen)).toEqual(ONLY_SOURCES);
    calls.answer(1, () => ({ counts: { github: 23 } }));
    expect(await others(screen)).toEqual(withCounts('23 tools', '0 tools'));
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  // This is the state of a user who has the Plugin only in `cli.json`.
  test('does not show after a failed call, with no toast', async () => {
    const calls = heldBackCounts();
    const { screen, fake } = await openList({ askToolCounts: calls.send });
    calls.answer(1, () => ({ counts: { github: 23 } }));
    expect(await others(screen)).toEqual(withCounts('23 tools', '0 tools'));
    fake.emit('plugin.updated', APP);
    await screen.frame();
    calls.fail(2);
    expect(await others(screen)).toEqual(ONLY_SOURCES);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test.each<[string, ToolCountsAnswer]>([
    ['no object', null],
    ['no counts', {}],
    ['counts that are not an object', { counts: 3 }],
    ['counts in a list', { counts: [3] }],
    ['a count that is not a number', { counts: { github: '3', linear: 1 } }],
    ['a count that is not an integer', { counts: { github: 1.5 } }],
    ['a negative count', { counts: { github: -1 } }],
  ])('does not show after an answer with %s, with no toast', async (_case, answer) => {
    const { screen, fake } = await openList({ askToolCounts: () => Promise.resolve(answer) });
    expect(await others(screen)).toEqual(ONLY_SOURCES);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });
});

describe('the calls for the tool counts', () => {
  test.each(['config.updated', 'plugin.updated', 'mcp.status.changed'] as const)(
    'occur again after %s',
    async (type) => {
      const calls = heldBackCounts();
      const { screen, fake } = await openList({ askToolCounts: calls.send });
      calls.answer(1, () => ({ counts: { github: 2 } }));
      expect(await others(screen)).toEqual(withCounts('2 tools', '0 tools'));
      fake.emit(type, APP);
      // The previous count shows until the new answer arrives.
      expect(await others(screen)).toEqual(withCounts('2 tools', '0 tools'));
      calls.answer(2, () => ({ counts: { github: 3, linear: 1 } }));
      expect(await others(screen)).toEqual(withCounts('3 tools', '1 tool'));
      expect(calls.inputs).toEqual([APP, APP, APP]);
      screen.release();
      screen.destroy();
    },
  );

  test('occur when the user opens the list, and not when the user closes it', async () => {
    const calls = heldBackCounts();
    const { screen } = await open({ askToolCounts: calls.send });
    expect(calls.inputs).toEqual([APP]);
    await clickList(screen);
    await screen.frame();
    expect(calls.inputs).toEqual([APP, APP]);
    await clickList(screen);
    await screen.frame();
    expect(calls.inputs).toEqual([APP, APP]);
    await clickList(screen);
    await screen.frame();
    expect(calls.inputs).toEqual([APP, APP, APP]);
    // The answer of an older call can arrive last.
    calls.answer(2, () => ({ counts: { github: 5 } }));
    calls.answer(0, () => ({ counts: { github: 1 } }));
    expect(await others(screen)).toEqual(withCounts('5 tools', '0 tools'));
    screen.destroy();
  });

  test('occur 1 time more, 1 second after the last of many mcp.status.changed', async () => {
    const calls = heldBackCounts();
    const { screen, fake } = await openList({ askToolCounts: calls.send });
    // The click of the test needs the real timers.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fake.emit('mcp.status.changed', APP);
    vi.advanceTimersByTime(900);
    fake.emit('mcp.status.changed', APP);
    await screen.frame();
    // opencode did not add the tools yet.
    calls.answer(3, () => ({ counts: {} }));
    vi.advanceTimersByTime(999);
    expect(await others(screen)).toEqual(withCounts('0 tools', '0 tools'));
    expect(calls.inputs).toHaveLength(4);
    vi.advanceTimersByTime(1);
    await screen.frame();
    calls.answer(4, () => ({ counts: { github: 23 } }));
    expect(await others(screen)).toEqual(withCounts('23 tools', '0 tools'));
    vi.advanceTimersByTime(10_000);
    await screen.frame();
    expect(calls.inputs).toHaveLength(5);
    screen.destroy();
  });

  test('stop when the Plugin stops, also 1 second after mcp.status.changed', async () => {
    const calls = heldBackCounts();
    const { screen, fake } = await openList({ askToolCounts: calls.send });
    // The click of the test needs the real timers.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fake.emit('mcp.status.changed', APP);
    await screen.frame();
    const sent = calls.inputs.length;
    const timers = vi.getTimerCount();
    screen.release();
    expect(vi.getTimerCount()).toBe(timers - 1);
    fake.emit('mcp.status.changed', APP);
    vi.advanceTimersByTime(10_000);
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
    expect(calls.inputs).toHaveLength(sent);
    screen.destroy();
  });

  test('are for the location of the session on the screen', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const asked: Array<string> = [];
    const { screen } = await open(
      {
        sessions: () => ({ ses_1: APP, ses_2: SITE }),
        mcpServers: () => ({ [APP]: servers('github'), [SITE]: servers('github') }),
        readConfig: () => Promise.resolve([]),
        askToolCounts: (directory) => {
          asked.push(directory);
          return Promise.resolve({ counts: { github: directory === APP ? 2 : 8 } });
        },
      },
      sessionID,
    );
    await clickList(screen);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', '2 tools')]);
    setSessionID('ses_2');
    await screen.frame();
    await clickList(screen);
    expect(await others(screen)).toEqual([otherRow(CONNECTED, 'github', '8 tools')]);
    expect(asked).toEqual([APP, APP, SITE, SITE]);
    screen.destroy();
  });
});
