import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { Reply, SessionMessage, ToolCall } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost, revertWith } from './fake-host.ts';
import { CONNECTED, FIRST, SECOND, STILL } from './glyphs.ts';
import { heldBackRequests } from './held-back.ts';
import { executeCall, executed, failedCall, ownCall, row } from './mcp-calls.ts';
import { assistant, callReply, skillCall, subagentCall, user } from './messages.ts';
import { APP, innerRow, NO_CALLS, serverRow, servers } from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

type Messages = ReadonlyArray<SessionMessage>;
// The messages of each session.
type Sessions = Readonly<Record<string, Messages>>;
type Statuses = Readonly<Record<string, 'idle' | 'running'>>;

const WIDTH = 37;
const FRAME_MS = 100;
// The number of messages that opencode holds after a resume.
const HELD = 20;
// The row of the first server.
const SERVER_ROW = 2;

type Opened = {
  readonly screen: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  readonly requests: ReturnType<typeof heldBackRequests>;
  // Changes the messages that opencode holds for the given sessions.
  readonly hold: (sessions: Sessions) => void;
  readonly setStatuses: (statuses: Statuses) => void;
  readonly setRevert: (messageID: string | undefined) => void;
  // The rows of the used servers and their tools, or the text that replaces them.
  readonly rows: () => Promise<ReadonlyArray<string>>;
  // Opens or folds the first server.
  readonly toggle: () => Promise<void>;
  // Answers the request `index` with all messages of its session.
  readonly answer: (index: number, all: Sessions) => Promise<void>;
};

// Draws the Sidebar for the session `ses_1` with the servers `github` and `linear`. The test answers each request.
async function open(start: Sessions, startStatuses: Statuses = {}): Promise<Opened> {
  const [held, setHeld] = createSignal(start);
  const [statuses, setStatuses] = createSignal(startStatuses);
  const [revert, setRevert] = createSignal<string>();
  const requests = heldBackRequests();
  const fake = fakeHost({
    sessions: () => ({ ses_1: APP }),
    messages: held,
    statuses,
    reverts: () => ({ ses_1: revert() }),
    loadMessages: requests.loadMessages,
    mcpServers: () => ({ [APP]: servers('github', 'linear') }),
  });
  const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: WIDTH }), 'MCP');
  await screen.frame();
  return {
    screen,
    fake,
    requests,
    hold: (sessions) => {
      setHeld((all) => ({ ...all, ...sessions }));
    },
    setStatuses: (value) => {
      setStatuses(value);
    },
    setRevert: revertWith(fake, setRevert),
    rows: async () => {
      const rows = (await screen.frame()).slice(2);
      const end = rows.indexOf('');
      return end === -1 ? rows : rows.slice(0, end);
    },
    toggle: async () => {
      await screen.frame();
      await screen.click(8, SERVER_ROW);
    },
    answer: async (index, all) => {
      requests.answer(index, all[requests.inputs[index]?.sessionID ?? ''] ?? []);
      await screen.frame();
    },
  };
}

// A message that starts the subagent `sessionID`. opencode completes the call also while the subagent still runs.
const start = (sessionID: string, agent?: string, created = 0): SessionMessage =>
  callReply(
    `msg_start_${sessionID}_${created}`,
    subagentCall(sessionID, agent, 'completed', created),
  );

// A completed call of 1 tool in `execute` at the time `created`.
const callAt = (tool: string, created: number, status?: string): SessionMessage =>
  callReply(`msg_${tool}_${created}`, executeCall([row(tool, status)], 'completed', created));

// The messages `msg_0`, `msg_1`, and so on. Each message with no given calls is a user message.
const history = (
  count: number,
  calls: Readonly<Record<number, ReadonlyArray<ToolCall>>> = {},
): Messages =>
  Array.from({ length: count }, (_, index) => {
    const own = calls[index];
    return own === undefined ? user(`msg_${index}`) : callReply(`msg_${index}`, ...own);
  });

const github = (count: number, sign?: '+' | '−'): string =>
  serverRow(CONNECTED, 'github', `×${count}`, sign);
const searchCall = executeCall([row('github.search')]);

// A reply that did not end.
const unfinished = (id: string, ...content: Reply['content']): Reply => ({
  ...assistant(id, { created: 1 }),
  content,
});

describe('the calls in the older messages', () => {
  test('counts a call in the oldest of 3 pages, with 1 request for each page', async () => {
    const all = {
      ses_1: history(500, {
        50: [executeCall([row('github.search')])],
        350: [ownCall('github_search')],
        490: [executeCall([row('github.search')])],
      }),
    };
    const { screen, requests, rows, answer } = await open({ ses_1: all.ses_1.slice(-HELD) });
    expect(await rows()).toEqual([github(1)]);
    await answer(0, all);
    expect(await rows()).toEqual([github(2)]);
    await answer(1, all);
    expect(await rows()).toEqual([github(2)]);
    await answer(2, all);
    expect(await rows()).toEqual([github(3)]);
    await screen.frame();
    expect(requests.inputs).toEqual([
      { sessionID: 'ses_1', limit: 200, order: 'desc' },
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_300' },
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_100' },
    ]);
    screen.destroy();
  });

  test('changes the count when a page arrives while folded', async () => {
    const all = { ses_1: history(300, { 50: [searchCall], 290: [searchCall] }) };
    const { screen, answer } = await open({ ses_1: all.ses_1.slice(-HELD) });
    await screen.click(0, 0);
    expect((await screen.frame())[0]).toMatch(/ ×1$/);
    await answer(0, all);
    await answer(1, all);
    expect((await screen.frame())[0]).toMatch(/ ×2$/);
    screen.destroy();
  });

  test('keeps the known calls after a failed request, with no toast', async () => {
    const all = {
      ses_1: history(700, { 150: [searchCall], 550: [searchCall], 690: [searchCall] }),
    };
    const { screen, fake, requests, rows, answer } = await open({ ses_1: all.ses_1.slice(-HELD) });
    await answer(0, all);
    requests.fail(1);
    expect(await rows()).toEqual([github(2)]);
    expect(requests.inputs).toHaveLength(2);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('keeps the state of each call', async () => {
    const calls = [
      executeCall([
        row('github.search', 'error'),
        row('github.search', 'interrupted'),
        row('github.search'),
        null,
        { tool: 7 },
      ]),
      // A row of an ended call was interrupted.
      executeCall([row('github.search', 'running')], 'error'),
      failedCall('github_search', 'unknown'),
      failedCall('github_search', 'aborted'),
    ];
    const all = { ses_1: history(100, { 10: calls }) };
    const { screen, rows, toggle, answer } = await open({ ses_1: all.ses_1.slice(-HELD) });
    await answer(0, all);
    await toggle();
    expect(await rows()).toEqual([github(6, '−'), innerRow('search', '2 failed  ×6')]);
    screen.destroy();
  });

  test('keeps the counts after a compaction', async () => {
    const all = {
      ses_1: history(100, { 10: [searchCall] }).with(90, {
        id: 'msg_90',
        type: 'compaction',
        status: 'completed',
      }),
    };
    const { screen, rows, answer } = await open({ ses_1: all.ses_1.slice(-HELD) });
    await answer(0, all);
    expect(await rows()).toEqual([github(1)]);
    screen.destroy();
  });

  test('does not keep the input and the metadata of a row', async () => {
    setFlagsFromString('--expose_gc');
    const collectGarbage: () => void = runInNewContext('gc');
    const values: Array<WeakRef<object>> = [];
    // A reply with a row as the server and opencode give it.
    const withInput = (id: string): SessionMessage => {
      const input = { query: 'The input of the call' };
      const metadata = { title: 'The metadata of the call' };
      values.push(new WeakRef(input), new WeakRef(metadata));
      return callReply(id, {
        ...searchCall,
        state: {
          status: 'completed',
          input: {},
          metadata: { toolCalls: [{ ...row('github.search'), input, metadata }] },
        },
      });
    };
    const [held, setHeld] = createSignal<Messages>([withInput('msg_2')]);
    const fake = fakeHost({
      messages: () => ({ ses_1: held() }),
      mcpServers: () => ({ [APP]: servers('github') }),
      loadMessages: () =>
        Promise.resolve({ data: [withInput('msg_2'), withInput('msg_1')], cursor: {} }),
    });
    const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: WIDTH }), 'MCP');
    await screen.frame();
    // opencode drops the messages of the session.
    setHeld([]);
    expect((await screen.frame()).slice(2)).toEqual([github(2)]);
    collectGarbage();
    expect(values.map((value) => value.deref())).toEqual(values.map(() => undefined));
    screen.destroy();
  });
});

describe('the calls of the subagents', () => {
  test('counts the calls of each level, and shows the agent of a tool that only a subagent called', async () => {
    const { screen, rows, toggle } = await open({
      ses_1: [callAt('github.get_file_contents', 1), start('ses_a', 'explore')],
      ses_a: [callAt('github.search_issues', 2), start('ses_b', 'review')],
      ses_b: [callAt('github.search_issues', 3), callAt('github.list', 4)],
    });
    await toggle();
    expect(await rows()).toEqual([
      github(4, '−'),
      innerRow('list', '@review  ×1'),
      innerRow('search_issues', '@explore  ×2'),
      innerRow('get_file_contents', '×1'),
    ]);
    expect(screen.fg(SERVER_ROW + 1, 27)).toEqual(theme.text.muted);
    screen.destroy();
  });

  test('takes the agent of the first call also when that call failed, and the newest agent of a continued subagent', async () => {
    const { screen, rows, toggle } = await open({
      ses_1: [start('ses_a', 'explore', 10), start('ses_b', 'review'), start('ses_a', 'plan', 20)],
      ses_a: [callAt('github.search', 15, 'error'), callAt('github.list', 25)],
      ses_b: [callAt('github.search', 16)],
    });
    await toggle();
    expect((await rows()).slice(1)).toEqual([
      innerRow('list', '@plan  ×1'),
      innerRow('search', '@explore  1 failed  ×2'),
    ]);
    screen.destroy();
  });

  test('shows no agent for a tool that the session also called, also after a failed call', async () => {
    const { screen, rows, toggle } = await open({
      ses_1: [start('ses_a'), callAt('github.search', 5, 'error')],
      ses_a: [callAt('github.search', 1)],
    });
    await toggle();
    expect((await rows()).slice(1)).toEqual([innerRow('search', '1 failed  ×2')]);
    screen.destroy();
  });

  test('shows no agent while a call of the tool runs', async () => {
    const { screen, hold, rows, toggle } = await open(
      {
        ses_1: [start('ses_a')],
        ses_a: [
          callAt('github.search', 1),
          callReply('msg_2', ownCall('github_search', 'running')),
        ],
      },
      { ses_a: 'running' },
    );
    await toggle();
    expect((await rows())[1]).toBe(innerRow('search', '×2'));
    hold({ ses_a: [callAt('github.search', 1), callReply('msg_2', ownCall('github_search'))] });
    expect((await rows())[1]).toBe(innerRow('search', '@review  ×2'));
    screen.destroy();
  });

  test('puts the tool with the newest call of all sessions first', async () => {
    const { screen, rows, toggle } = await open({
      ses_1: [callAt('github.a', 1), start('ses_a'), callAt('github.b', 5)],
      ses_a: [callAt('github.c', 3), callAt('github.a', 6)],
    });
    await toggle();
    expect((await rows()).slice(1)).toEqual([
      innerRow('a', '×2'),
      innerRow('b', '×1'),
      innerRow('c', '@review  ×1'),
    ]);
    screen.destroy();
  });

  test('moves the mark only while the session of the subagent runs', async () => {
    const { screen, setStatuses, rows } = await open(
      {
        ses_1: [start('ses_a')],
        ses_a: [callReply('msg_1', executeCall([row('github.search', 'running')], 'running'))],
      },
      { ses_a: 'running' },
    );
    expect(await rows()).toEqual([serverRow(FIRST, 'github', '×1')]);
    await screen.advance(FRAME_MS);
    expect(await rows()).toEqual([serverRow(SECOND, 'github', '×1')]);
    setStatuses({ ses_1: 'running', ses_a: 'idle' });
    expect(await rows()).toEqual([serverRow(STILL, 'github', '×1')]);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    screen.destroy();
  });

  // The call of `github` is in the session, and the call of `linear` is in its subagent.
  test.each([
    ['the subagent', { ses_a: 'running' }, STILL, FIRST],
    ['the session', { ses_1: 'running' }, FIRST, STILL],
  ] as const)(
    'moves the 1 mark of the folded title row while only %s runs',
    async (_case, statuses, ofGithub, ofLinear) => {
      const { screen, setStatuses, rows } = await open(
        {
          ses_1: [callReply('msg_1', ownCall('github_search', 'running')), start('ses_a')],
          ses_a: [callReply('msg_2', ownCall('linear_read', 'running'))],
        },
        statuses,
      );
      expect(await rows()).toEqual([
        serverRow(ofGithub, 'github', '×1'),
        serverRow(ofLinear, 'linear', '×1'),
      ]);
      await screen.click(0, 0);
      const items = async (): Promise<string | undefined> =>
        (await screen.frame())[0]?.split(':')[1]?.trim();
      expect(await items()).toBe(`${FIRST}  2  ×2`);
      await screen.advance(FRAME_MS);
      expect(await items()).toBe(`${SECOND}  2  ×2`);
      setStatuses({});
      expect(await items()).toBe(`${STILL}  2  ×2`);
      screen.destroy();
    },
  );

  test('counts the calls in the older messages of a subagent', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a', 'explore')],
      ses_a: history(250, { 10: [searchCall] }),
    };
    const { screen, requests, rows, answer } = await open({ ses_1: all['ses_1']! });
    expect(await rows()).toEqual([NO_CALLS]);
    for (const index of [0, 1, 2]) {
      await answer(index, all);
    }
    expect(await rows()).toEqual([github(1)]);
    expect(requests.inputs.map(({ sessionID }) => sessionID)).toEqual(['ses_1', 'ses_a', 'ses_a']);
    screen.destroy();
  });

  test('hides the calls after a revert, shows them after a cancel, and removes them after a new prompt', async () => {
    const first = executed('msg_1', 'linear.read');
    const all: Sessions = {
      ses_1: [first, user('msg_prompt'), start('ses_a')],
      ses_a: [callAt('github.search', 1), start('ses_b')],
      ses_b: [callAt('github.list', 2)],
    };
    const { screen, fake, requests, hold, setRevert, rows, answer } = await open({
      ses_1: all['ses_1']!,
    });
    for (const index of [0, 1, 2]) {
      await answer(index, all);
    }
    const linear = serverRow(CONNECTED, 'linear', '×1');
    expect(await rows()).toEqual([github(2), linear]);
    setRevert('msg_prompt');
    expect(await rows()).toEqual([linear]);
    setRevert(undefined);
    expect(await rows()).toEqual([github(2), linear]);
    setRevert('msg_prompt');
    await screen.frame();
    setRevert(undefined);
    hold({ ses_1: [first, user('msg_new')] });
    fake.completeRevert({ sessionID: 'ses_1', to: 'msg_prompt' });
    expect(await rows()).toEqual([linear]);
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });
});

describe('the calls after opencode dropped the messages of a subagent', () => {
  // The reply has 2 ended calls and 2 calls that run.
  const step = unfinished(
    'msg_step',
    executeCall([row('github.search'), row('github.list', 'running')], 'running', 1),
    ownCall('github_search', 'completed', 2),
    ownCall('github_list', 'running', 3),
  );
  const main: Sessions = { ses_1: [start('ses_a')] };

  // Shows the reply live, and then drops it. The request 2 for the subagent then runs.
  const openDropped = async (): Promise<Opened> => {
    const opened = await open(main, { ses_1: 'running', ses_a: 'running' });
    await opened.answer(0, main);
    await opened.answer(1, {});
    opened.hold({ ses_a: [step] });
    expect(await opened.rows()).toEqual([serverRow(FIRST, 'github', '×4')]);
    opened.hold({ ses_a: [] });
    await opened.screen.frame();
    return opened;
  };

  test('keeps the ended calls, but not the calls that ran, after a failed request', async () => {
    const { screen, fake, requests, rows, toggle } = await openDropped();
    expect(await rows()).toEqual([github(2)]);
    requests.fail(2);
    await toggle();
    expect(await rows()).toEqual([github(2, '−'), innerRow('search', '@review  ×2')]);
    expect(requests.inputs).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('counts the calls that ran again after a good request', async () => {
    const { screen, rows, answer } = await openDropped();
    await answer(2, { ses_a: [step] });
    // The mark can be at each of its first 2 frames.
    expect([FIRST, SECOND].map((mark) => serverRow(mark, 'github', '×4'))).toContain(
      (await rows())[0],
    );
    screen.destroy();
  });
});

test('Skills and MCP together load each page 1 time', async () => {
  const all: Sessions = {
    ses_1: [start('ses_a'), ...history(250)],
    ses_a: history(250, { 10: [searchCall, skillCall('docs')] }),
  };
  const { screen, requests, rows, answer } = await open({ ses_1: all['ses_1']!.slice(-HELD) });
  for (const index of [0, 1, 2, 3]) {
    await answer(index, all);
  }
  expect(await rows()).toEqual([github(1)]);
  expect(requests.inputs.map(({ sessionID }) => sessionID)).toEqual([
    'ses_1',
    'ses_1',
    'ses_a',
    'ses_a',
  ]);
  screen.destroy();
});
