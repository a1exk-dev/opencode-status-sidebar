import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { Reply, SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost, revertWith } from './fake-host.ts';
import { FAILED, FIRST, PROJECT, SECOND, STILL } from './glyphs.ts';
import { heldBackRequests } from './held-back.ts';
import { assistant, callReply, skillCall, subagentCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

type Messages = ReadonlyArray<SessionMessage>;
// The messages of each session.
type Sessions = Readonly<Record<string, Messages>>;
type Statuses = Readonly<Record<string, 'idle' | 'running'>>;

const APP = '/srv/app';
const WIDTH = 37;
const FRAME_MS = 100;

// The skill list has these skills. Each of them is a skill of the project.
const OFFERED = ['commit', 'docs', 'plan', 'report', 'triage'].map((id) => ({
  id,
  name: id,
  path: `${APP}/.opencode/skills/${id}/SKILL.md`,
}));

type Opened = {
  readonly screen: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  readonly requests: ReturnType<typeof heldBackRequests>;
  // Changes the messages that opencode holds for the given sessions.
  readonly hold: (sessions: Sessions) => void;
  readonly setStatuses: (statuses: Statuses) => void;
  readonly setRevert: (messageID: string | undefined) => void;
  // Opens the tab of a session.
  readonly show: (sessionID: string) => Promise<void>;
  // The name and the text at the right of each used skill, from the top to the bottom.
  readonly used: () => Promise<ReadonlyArray<string>>;
  // The mark of the first used skill.
  readonly mark: () => Promise<string | undefined>;
  // The session of each request, in the sequence of the requests.
  readonly asked: () => ReadonlyArray<string>;
  // Answers the request `index` with all messages of its session.
  readonly answer: (index: number, all: Sessions) => Promise<void>;
};

// Draws the Sidebar for the session `ses_1`. The test answers each request.
async function open(start: Sessions, startStatuses: Statuses = {}): Promise<Opened> {
  const [sessionID, setSessionID] = createSignal('ses_1');
  const [held, setHeld] = createSignal(start);
  const [statuses, setStatuses] = createSignal(startStatuses);
  const [revert, setRevert] = createSignal<string>();
  const requests = heldBackRequests();
  const fake = fakeHost({
    // After a resume, opencode does not know the session of a subagent.
    sessions: () => ({ ses_1: APP, ses_2: APP }),
    messages: held,
    statuses,
    reverts: () => ({ ses_1: revert() }),
    loadMessages: requests.loadMessages,
    skills: () => ({ [APP]: OFFERED }),
  });
  const sidebar = await openSidebar(fake, fakeGit().git, { sessionID, width: WIDTH });
  const screen = onlyPlugin(sidebar, 'Skills');
  await screen.frame();
  const rows = async (): Promise<ReadonlyArray<ReadonlyArray<string>>> =>
    (await screen.frame())
      .slice(2)
      .filter((row) => /^ {2}\S {2}\S/u.test(row))
      .map((row) => row.trim().split(/ {2,}/));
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
    show: async (id) => {
      setSessionID(id);
      await screen.frame();
    },
    used: async () => (await rows()).map((cells) => cells.slice(1).join(' ')),
    mark: async () => (await rows())[0]?.[0],
    asked: () => requests.inputs.map((input) => input.sessionID),
    answer: async (index, all) => {
      requests.answer(index, all[requests.inputs[index]?.sessionID ?? ''] ?? []);
      await screen.frame();
    },
  };
}

const load = (
  id: string,
  created: number,
  status?: 'running' | 'completed' | 'error',
): SessionMessage => callReply(`msg_${id}_${created}`, skillCall(id, { created, status }));

const start = (
  sessionID: string,
  agent?: string,
  status?: 'running' | 'completed' | 'error',
): SessionMessage => callReply(`msg_start_${sessionID}`, subagentCall(sessionID, agent, status));

// A call for the subagent `ses_a` at the time `created`.
const callAt = (created: number, agent?: string): SessionMessage =>
  callReply(`msg_start_${created}`, subagentCall('ses_a', agent, 'completed', created));

describe('the skills of the subagents', () => {
  test('shows a skill of a running subagent live, with the agent name in the muted color', async () => {
    const { screen, hold, used } = await open(
      { ses_1: [start('ses_a', 'review', 'running')] },
      { ses_1: 'running', ses_a: 'running' },
    );
    expect(await used()).toEqual([]);
    hold({ ses_a: [load('docs', 1)] });
    expect(await screen.frame()).toEqual([
      '▼ Skills:                         1/5',
      '',
      `  ${PROJECT}  docs                     @review`,
      '',
      '  4 more available                  +',
    ]);
    expect(screen.fg(2, 30)).toEqual(theme.text.muted);
    screen.destroy();
  });

  test.each([
    ['a good load of the session', 'completed', 'completed', 'docs project'],
    ['a load in progress of the session', 'running', 'completed', 'docs project'],
    ['a failed load of the session', 'error', 'completed', 'docs @review'],
    ['a failed load of the session and a load in progress', 'error', 'running', 'docs @review'],
    ['2 failed loads', 'error', 'error', 'docs failed'],
  ] as const)('shows the correct text with %s', async (_case, own, other, expected) => {
    const { screen, used } = await open({
      ses_1: [load('docs', 2, own), start('ses_a')],
      ses_a: [load('docs', 1, other)],
    });
    expect(await used()).toEqual([expected]);
    screen.destroy();
  });

  test('shows the name of the subagent with the first load', async () => {
    const { screen, used } = await open({
      ses_1: [start('ses_a', 'review'), start('ses_b', 'explore')],
      ses_a: [load('docs', 5), load('plan', 1, 'error')],
      ses_b: [load('docs', 3), load('plan', 6)],
    });
    // A failed load is no use.
    expect(await used()).toEqual(['docs @explore', 'plan @explore']);
    screen.destroy();
  });

  // The agent can continue a subagent with a different agent.
  test('shows the agent of the newest call that started before the first load', async () => {
    const { screen, used } = await open({
      ses_1: [callAt(10, 'explore'), callAt(20, 'review'), callAt(30, 'plan')],
      ses_a: [
        // The clock of the call can be later than the load.
        load('triage', 5),
        load('commit', 15),
        load('docs', 16, 'error'),
        load('docs', 25),
        load('plan', 30),
        load('commit', 35),
      ],
    });
    expect(await used()).toEqual([
      'plan @plan',
      'docs @review',
      'commit @explore',
      'triage @explore',
    ]);
    screen.destroy();
  });

  test('puts the skills of all sessions in the sequence of their first loads', async () => {
    const { screen, used } = await open({
      ses_1: [
        load('docs', 1),
        start('ses_a', 'review'),
        start('ses_b', 'explore'),
        load('plan', 4),
      ],
      ses_a: [load('commit', 3), load('docs', 6)],
      ses_b: [load('report', 2)],
    });
    expect(await used()).toEqual([
      'plan project',
      'commit @review',
      'report @explore',
      'docs project',
    ]);
    screen.destroy();
  });

  test('shows a skill of a subagent of a subagent, and reads 2 sessions that start each other one time', async () => {
    const { screen, used } = await open({
      ses_1: [start('ses_a', 'review')],
      ses_a: [start('ses_b', 'explore')],
      ses_b: [load('docs', 1), start('ses_a', 'other'), start('ses_1', 'other')],
    });
    expect(await used()).toEqual(['docs @explore']);
    screen.destroy();
  });

  test.each([
    ['no text as the session', { agent: 'review' }, { sessionID: 7 }],
    ['no session', { agent: 'review' }, {}],
    ['no agent name', {}, { sessionID: 'ses_a' }],
  ])('ignores a call with %s', async (_case, input, metadata) => {
    const call = subagentCall('ses_a');
    const { screen, used } = await open({
      ses_1: [callReply('msg_1', { ...call, state: { status: 'completed', input, metadata } })],
      ses_a: [load('docs', 1)],
    });
    expect(await used()).toEqual([]);
    screen.destroy();
  });

  test('shows the skills of a failed subagent', async () => {
    const { screen, used } = await open({
      ses_1: [start('ses_a', 'review', 'error')],
      ses_a: [load('docs', 1)],
    });
    expect(await used()).toEqual(['docs @review']);
    screen.destroy();
  });

  test('moves the mark only while the session of the subagent runs', async () => {
    const { screen, setStatuses, mark } = await open(
      { ses_1: [start('ses_a')], ses_a: [load('docs', 1, 'running')] },
      { ses_1: 'idle', ses_a: 'running' },
    );
    expect(await mark()).toBe(FIRST);
    await screen.advance(FRAME_MS);
    expect(await mark()).toBe(SECOND);
    setStatuses({ ses_1: 'running', ses_a: 'idle' });
    expect(await mark()).toBe(STILL);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    screen.destroy();
  });

  test('has 1 moving mark in the folded title row for a moving and a still load', async () => {
    const { screen, setStatuses } = await open(
      {
        ses_1: [load('plan', 1, 'running'), start('ses_a')],
        ses_a: [load('docs', 2, 'running'), load('commit', 3), load('report', 4, 'error')],
      },
      { ses_1: 'idle', ses_a: 'running' },
    );
    await screen.click(0, 0);
    const title = async (): Promise<string | undefined> =>
      (await screen.frame())[0]?.split(':')[1]?.trim();
    expect(await title()).toBe(`${FIRST}  2  ${FAILED}  1  ${PROJECT}  1`);
    await screen.advance(FRAME_MS);
    expect(await title()).toBe(`${SECOND}  2  ${FAILED}  1  ${PROJECT}  1`);
    setStatuses({});
    expect(await title()).toBe(`${STILL}  2  ${FAILED}  1  ${PROJECT}  1`);
    screen.destroy();
  });
});

// `count` user messages, with the given messages at the start.
const history = (sessionID: string, count: number, ...first: Messages): Messages => [
  ...first,
  ...Array.from({ length: count - first.length }, (_, index) => user(`msg_${sessionID}_${index}`)),
];

describe('the subagents after a resume', () => {
  test('loads all pages of each subagent, one subagent after the other', async () => {
    const all: Sessions = {
      // The newer page has the call of `ses_b`, and the older page has the call of `ses_a`.
      ses_1: [start('ses_a', 'review'), ...history('ses_1', 250), start('ses_b', 'explore')],
      ses_a: history('ses_a', 250, load('docs', 1)),
      ses_b: history('ses_b', 450, load('plan', 2)),
    };
    const { screen, requests, used, asked, answer } = await open({
      ses_1: all['ses_1']!.slice(-20),
    });
    expect(asked()).toEqual(['ses_1', 'ses_b']);
    await answer(0, all);
    await answer(2, all);
    // `ses_a` waits for `ses_b`.
    expect(asked()).toEqual(['ses_1', 'ses_b', 'ses_1']);
    await answer(1, all);
    await answer(3, all);
    expect(await used()).toEqual([]);
    await answer(4, all);
    expect(await used()).toEqual(['plan @explore']);
    await answer(5, all);
    await answer(6, all);
    expect(await used()).toEqual(['plan @explore', 'docs @review']);
    expect(asked().slice(3)).toEqual(['ses_b', 'ses_b', 'ses_a', 'ses_a']);
    expect(requests.inputs[1]).toEqual({ sessionID: 'ses_b', limit: 200, order: 'desc' });
    screen.destroy();
  });

  test('finds a subagent of a subagent in an older page, and loads a subagent with 2 calls one time', async () => {
    const all: Sessions = {
      ses_1: [
        start('ses_a', 'review'),
        user(),
        callReply('msg_again', subagentCall('ses_a', 'other')),
      ],
      ses_a: history('ses_a', 250, start('ses_b', 'explore')),
      ses_b: [load('docs', 1)],
    };
    const { screen, used, asked, answer } = await open({ ses_1: all['ses_1']! });
    for (const index of [0, 1, 2, 3]) {
      await answer(index, all);
    }
    expect(await used()).toEqual(['docs @explore']);
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_a', 'ses_b']);
    screen.destroy();
  });

  test('keeps the skills of the other subagents after a failed request, with no toast', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a', 'review'), start('ses_b', 'explore')],
      ses_b: [load('docs', 1)],
    };
    const { screen, fake, requests, used, asked, answer } = await open({ ses_1: all['ses_1']! });
    await answer(0, all);
    requests.fail(1);
    await screen.frame();
    await answer(2, all);
    expect(await used()).toEqual(['docs @explore']);
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_b']);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('continues while folded, and loads no page again after the title row opens', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a')],
      ses_a: history('ses_a', 250, load('docs', 1)),
    };
    const { screen, used, asked, answer } = await open({ ses_1: all['ses_1']! });
    await screen.click(0, 0);
    for (const index of [0, 1, 2]) {
      await answer(index, all);
    }
    expect((await screen.frame())[0]).toContain(`${PROJECT}  1`);
    await screen.click(0, 0);
    expect(await used()).toEqual(['docs @review']);
    expect(asked()).toHaveLength(3);
    screen.destroy();
  });

  test('counts only the subagents of the session on the screen, and loads no page again', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a', 'review')],
      ses_2: [start('ses_b', 'explore')],
      ses_a: [load('docs', 1)],
      ses_b: [load('plan', 1)],
    };
    const { screen, show, used, asked, answer } = await open({
      ses_1: all['ses_1']!,
      ses_2: all['ses_2']!,
    });
    await answer(0, all);
    await answer(1, all);
    expect(await used()).toEqual(['docs @review']);
    await show('ses_2');
    expect(await used()).toEqual([]);
    await answer(2, all);
    await answer(3, all);
    expect(await used()).toEqual(['plan @explore']);
    await show('ses_1');
    expect(await used()).toEqual(['docs @review']);
    await show('ses_2');
    expect(await used()).toEqual(['plan @explore']);
    expect(asked().toSorted()).toEqual(['ses_1', 'ses_2', 'ses_a', 'ses_b']);
    screen.destroy();
  });
});

describe('a revert of a call of a subagent', () => {
  test('hides the skills, shows them after a cancel, and removes them after a new prompt', async () => {
    const all: Sessions = {
      ses_1: [load('plan', 1), user('msg_prompt'), start('ses_a')],
      ses_a: [start('ses_b', 'explore'), load('docs', 2)],
      ses_b: [load('commit', 3)],
    };
    const { screen, fake, hold, setRevert, used, asked, answer } = await open({
      ses_1: all['ses_1']!,
    });
    for (const index of [0, 1, 2]) {
      await answer(index, all);
    }
    const every = ['commit @explore', 'docs @review', 'plan project'];
    expect(await used()).toEqual(every);
    setRevert('msg_prompt');
    expect(await used()).toEqual(['plan project']);
    setRevert(undefined);
    expect(await used()).toEqual(every);
    setRevert('msg_prompt');
    await screen.frame();
    setRevert(undefined);
    hold({ ses_1: [load('plan', 1), user('msg_new')] });
    fake.completeRevert({ sessionID: 'ses_1', to: 'msg_prompt' });
    expect(await used()).toEqual(['plan project']);
    expect(asked()).toHaveLength(3);
    screen.destroy();
  });
});

describe('a subagent whose messages opencode dropped', () => {
  test('shows each used skill also when opencode then holds no message', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a')],
      ses_a: [load('docs', 1), ...history('ses_a', 30), load('plan', 2)],
    };
    const { screen, hold, used, asked, answer } = await open({ ses_1: all['ses_1']! });
    await answer(0, all);
    // The first page is from before the first message of the subagent.
    await answer(1, {});
    hold({ ses_a: all['ses_a']! });
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    expect(asked()).toEqual(['ses_1', 'ses_a']);
    hold({ ses_a: [] });
    await screen.frame();
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_a']);
    await answer(2, all);
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    await screen.frame();
    expect(asked()).toHaveLength(3);
    screen.destroy();
  });

  test('shows a skill that the subagent used while a different tab was open', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a', 'review', 'running')],
      ses_a: [load('docs', 1), load('plan', 2)],
    };
    const { screen, hold, setStatuses, show, used, asked, answer } = await open(
      { ses_1: all['ses_1']!, ses_a: [load('docs', 1)] },
      { ses_1: 'running', ses_a: 'running' },
    );
    await answer(0, all);
    await answer(1, { ses_a: [load('docs', 1)] });
    await show('ses_2');
    await answer(2, {});
    hold({ ses_a: all['ses_a']! });
    setStatuses({});
    hold({ ses_a: [] });
    await show('ses_1');
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_2', 'ses_a']);
    await answer(3, all);
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    screen.destroy();
  });

  test('closes the gap when opencode then holds only the newest messages', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a')],
      ses_a: [
        load('docs', 1),
        user('msg_seen'),
        ...history('ses_a', 30, load('plan', 2)),
        ...history('new', 30),
      ],
    };
    const { screen, hold, used, asked, answer } = await open({
      ses_1: all['ses_1']!,
      ses_a: [load('docs', 1)],
    });
    await answer(0, all);
    await answer(1, { ses_a: [load('docs', 1)] });
    // The Plugin does not see `plan` live.
    hold({ ses_a: all['ses_a']!.slice(0, 2) });
    await screen.frame();
    hold({ ses_a: all['ses_a']!.slice(-20) });
    expect(await used()).toEqual(['docs @review']);
    await answer(2, all);
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_a']);
    screen.destroy();
  });

  test('loads the skills again after a failed first request', async () => {
    const all: Sessions = { ses_1: [start('ses_a')], ses_a: [load('docs', 1), load('plan', 2)] };
    const { screen, requests, hold, used, asked, answer } = await open(all);
    await answer(0, all);
    requests.fail(1);
    await screen.frame();
    expect(asked()).toEqual(['ses_1', 'ses_a']);
    hold({ ses_a: [] });
    await screen.frame();
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_a']);
    await answer(2, all);
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    expect(asked()).toHaveLength(3);
    screen.destroy();
  });

  test('keeps a skill that showed live after a failed request, with no toast', async () => {
    const all: Sessions = { ses_1: [start('ses_a')], ses_a: [load('docs', 1), load('plan', 2)] };
    const { screen, fake, requests, hold, used, asked, answer } = await open(all);
    await answer(0, all);
    await answer(1, { ses_a: [load('docs', 1)] });
    hold({ ses_a: [] });
    await screen.frame();
    requests.fail(2);
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    await screen.frame();
    expect(asked()).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('does not show a load that ran as a load in progress after a failed request', async () => {
    const main: Sessions = { ses_1: [start('ses_a', 'review', 'running')] };
    const step = unfinished(
      'msg_step',
      skillCall('plan', { created: 2 }),
      skillCall('docs', { created: 3, status: 'running' }),
      subagentCall('ses_b', 'explore', 'running', 4),
    );
    const { screen, requests, hold, used, asked, answer } = await open(
      { ...main, ses_b: [load('commit', 5)] },
      { ses_1: 'running', ses_a: 'running', ses_b: 'running' },
    );
    await answer(0, main);
    await answer(1, {});
    hold({ ses_a: [step] });
    await screen.frame();
    await answer(2, { ses_b: [load('commit', 5)] });
    expect(await used()).toEqual(['commit @explore', 'docs @review', 'plan @review']);
    hold({ ses_a: [] });
    await screen.frame();
    requests.fail(3);
    // The Plugin did not see the end of the load `docs`.
    expect(await used()).toEqual(['commit @explore', 'plan @review']);
    hold({ ses_a: [user('msg_next')] });
    await screen.frame();
    hold({ ses_a: [] });
    await screen.frame();
    await answer(4, { ses_a: [load('plan', 2), load('docs', 3), user('msg_next')] });
    expect((await used()).filter((row) => row.startsWith('docs'))).toEqual(['docs @review']);
    expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_b', 'ses_a', 'ses_a']);
    screen.destroy();
  });

  test('shows a load in progress again when the server tells that it still runs', async () => {
    const main: Sessions = { ses_1: [start('ses_a', 'review', 'running')] };
    const step = unfinished('msg_step', skillCall('docs', { created: 2, status: 'running' }));
    const { screen, hold, used, mark, answer } = await open(main, {
      ses_1: 'running',
      ses_a: 'running',
    });
    await answer(0, main);
    await answer(1, {});
    hold({ ses_a: [step] });
    await screen.frame();
    hold({ ses_a: [] });
    expect(await used()).toEqual([]);
    await answer(2, { ses_a: [step] });
    expect(await used()).toEqual(['docs @review']);
    expect([FIRST, SECOND]).toContain(await mark());
    screen.destroy();
  });

  test('shows no load in progress from the first page of a gap when the next page failed', async () => {
    const main: Sessions = { ses_1: [start('ses_a', 'review', 'running')] };
    const step = unfinished('msg_step', skillCall('docs', { created: 2, status: 'running' }));
    const all: Sessions = { ses_a: [...history('ses_a', 300, load('plan', 1)), step] };
    const { screen, requests, hold, used, asked, answer } = await open(main, {
      ses_1: 'running',
      ses_a: 'running',
    });
    await answer(0, main);
    await answer(1, { ses_a: all['ses_a']!.slice(0, 10) });
    hold({ ses_a: all['ses_a']!.slice(0, 11) });
    await screen.frame();
    hold({ ses_a: all['ses_a']!.slice(-20) });
    await screen.frame();
    await answer(2, all);
    requests.fail(3);
    expect(await used()).toEqual(['docs @review', 'plan @review']);
    hold({ ses_a: [] });
    await screen.frame();
    requests.fail(4);
    expect(await used()).toEqual(['plan @review']);
    expect(asked()).toHaveLength(5);
    screen.destroy();
  });

  test('sends 1 request for each drop while the requests fail, with no toast', async () => {
    const all: Sessions = { ses_1: [start('ses_a')], ses_a: [load('docs', 1), load('plan', 2)] };
    const { screen, fake, requests, hold, used, asked, answer } = await open(all);
    await answer(0, all);
    await answer(1, { ses_a: [load('docs', 1)] });
    hold({ ses_a: [] });
    await screen.frame();
    requests.fail(2);
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    await screen.frame();
    expect(asked()).toHaveLength(3);
    hold({ ses_a: [user('msg_new')] });
    await screen.frame();
    expect(asked()).toHaveLength(3);
    hold({ ses_a: [] });
    await screen.frame();
    expect(asked()).toHaveLength(4);
    requests.fail(3);
    await screen.frame();
    await screen.frame();
    expect(asked()).toHaveLength(4);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });
});

describe('a subagent that continued while a different tab was open', () => {
  const FIRST_CALL = callAt(1);
  const DOCS = load('docs', 2);
  const PLAN = load('plan', 6);

  test('shows the new skills when the subagent was idle before', async () => {
    const before: Sessions = { ses_1: [FIRST_CALL], ses_a: [DOCS] };
    const after: Sessions = { ses_1: [FIRST_CALL, callAt(5, 'explore')], ses_a: [DOCS, PLAN] };
    const { screen, hold, show, used, asked, answer } = await open({ ses_1: before['ses_1']! });
    await answer(0, before);
    await answer(1, before);
    await show('ses_2');
    await answer(2, {});
    hold({ ses_1: [] });
    await show('ses_1');
    hold({ ses_1: after['ses_1']! });
    await screen.frame();
    expect(asked().slice(3)).toEqual(['ses_a']);
    await answer(3, after);
    expect(await used()).toEqual(['plan @explore', 'docs @review']);
    await show('ses_2');
    await show('ses_1');
    expect(asked()).toHaveLength(4);
    screen.destroy();
  });

  test('asks again for a new call after a failed request', async () => {
    const before: Sessions = { ses_1: [FIRST_CALL], ses_a: [DOCS] };
    const { screen, requests, hold, used, asked, answer } = await open({ ses_1: before['ses_1']! });
    await answer(0, before);
    requests.fail(1);
    await screen.frame();
    expect(asked()).toHaveLength(2);
    hold({ ses_1: [FIRST_CALL, callAt(5, 'explore')] });
    await screen.frame();
    expect(asked()).toHaveLength(3);
    await answer(2, { ses_a: [DOCS, PLAN] });
    expect(await used()).toEqual(['plan @explore', 'docs @review']);
    screen.destroy();
  });

  test.each([
    ['first request', false],
    ['request for a gap', true],
  ])('shows the new skills when the user left during the %s', async (_case, isGap) => {
    const main: Sessions = { ses_1: [FIRST_CALL] };
    const { screen, hold, setStatuses, show, used, asked, answer } = await open(main, {
      ses_a: 'running',
    });
    await answer(0, main);
    if (isGap) {
      await answer(1, {});
      hold({ ses_a: [DOCS] });
      await screen.frame();
      hold({ ses_a: [] });
      await screen.frame();
    }
    await show('ses_2');
    const last = asked().length - 1;
    await answer(last, {});
    await answer(last - 1, { ses_a: [DOCS] });
    setStatuses({});
    await show('ses_1');
    expect(asked().slice(last + 1)).toEqual(['ses_a']);
    await answer(last + 1, { ses_a: [DOCS, PLAN] });
    expect(await used()).toEqual(['plan @review', 'docs @review']);
    await screen.frame();
    expect(asked()).toHaveLength(last + 2);
    screen.destroy();
  });
});

describe('the requests for more than 1 dropped subagent', () => {
  const IDS = ['ses_a', 'ses_b', 'ses_c'];
  const AGENTS = ['review', 'explore', 'plan'];

  test('sends the requests after a return one after the other', async () => {
    const main = IDS.map((id, index) => start(id, AGENTS[index]));
    const before: Sessions = { ses_1: main };
    const live = Object.fromEntries(IDS.map((id, index) => [id, [load(`old-${id}`, index)]]));
    const after: Sessions = Object.fromEntries(
      IDS.map((id, index) => [id, [...live[id]!, load(`new-${id}`, 10 + index)]]),
    );
    const { screen, requests, hold, show, used, asked, answer } = await open(before);
    for (const index of [0, 1, 2, 3]) {
      await answer(index, before);
    }
    hold(live);
    await screen.frame();
    await show('ses_2');
    await answer(4, {});
    hold(Object.fromEntries(IDS.map((id) => [id, []])));
    await show('ses_1');
    expect(asked().slice(5)).toHaveLength(1);
    await answer(5, after);
    expect(asked().slice(5)).toHaveLength(2);
    // A failed request does not stop the others.
    requests.fail(6);
    await screen.frame();
    expect(asked().slice(5)).toHaveLength(3);
    await answer(7, after);
    await screen.frame();
    expect(asked().slice(5).toSorted()).toEqual(IDS);
    expect((await used()).filter((row) => row.startsWith('new-'))).toHaveLength(2);
    screen.destroy();
  });

  test('sends no request for a gap during the request for the older page of a different subagent', async () => {
    const all: Sessions = {
      ses_1: [start('ses_a', 'review'), start('ses_b', 'explore')],
      ses_a: [load('docs', 1), load('plan', 5)],
      ses_b: history('ses_b', 250, load('commit', 2)),
    };
    const { screen, hold, used, asked, answer } = await open({ ses_1: all['ses_1']! });
    await answer(0, all);
    await answer(1, {});
    hold({ ses_a: [load('docs', 1)] });
    await answer(2, all);
    expect(asked().slice(2)).toEqual(['ses_b', 'ses_b']);
    hold({ ses_a: [] });
    await screen.frame();
    expect(asked()).toHaveLength(4);
    await answer(3, all);
    expect(asked().slice(4)).toEqual(['ses_a']);
    await answer(4, all);
    expect(await used()).toEqual(['plan @review', 'commit @explore', 'docs @review']);
    screen.destroy();
  });
});

// A reply that did not end when the server gave it.
const unfinished = (id: string, ...content: Reply['content']): Reply => ({
  ...assistant(id, { created: 1 }),
  content,
});

describe('a subagent with an unfinished reply in its first page', () => {
  const MAIN = [start('ses_a', 'review', 'running')];
  const RUNNING: Statuses = { ses_1: 'running', ses_a: 'running' };
  const DONE: Messages = [callReply('msg_step', skillCall('docs', { created: 2 }))];
  const PAGES: ReadonlyArray<readonly [string, Reply]> = [
    ['has no call', unfinished('msg_step')],
    ['has a call that runs', unfinished('msg_step', skillCall('docs', { status: 'running' }))],
  ];

  test.each(PAGES)(
    'shows a good load after the next reply when the page %s',
    async (_case, step) => {
      const { screen, hold, setStatuses, used, mark, asked, answer } = await open(
        { ses_1: MAIN },
        RUNNING,
      );
      await answer(0, { ses_1: MAIN });
      await answer(1, { ses_a: [step] });
      expect(asked()).toEqual(['ses_1', 'ses_a']);
      // opencode adds no message for the events of a reply that it does not hold.
      hold({ ses_a: [callReply('msg_next')] });
      await screen.frame();
      expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_a']);
      await answer(2, { ses_a: [...DONE, callReply('msg_next')] });
      expect(await used()).toEqual(['docs @review']);
      expect(await mark()).toBe(PROJECT);
      setStatuses({});
      await screen.frame();
      expect(asked()).toHaveLength(3);
      screen.destroy();
    },
  );

  test.each(PAGES)(
    'shows a good load after the end of the work when the page %s',
    async (_case, step) => {
      const { screen, setStatuses, used, mark, asked, answer } = await open(
        { ses_1: MAIN },
        RUNNING,
      );
      await answer(0, { ses_1: MAIN });
      await answer(1, { ses_a: [step] });
      setStatuses({});
      await screen.frame();
      expect(asked()).toEqual(['ses_1', 'ses_a', 'ses_a']);
      await answer(2, { ses_a: DONE });
      expect(await used()).toEqual(['docs @review']);
      expect(await mark()).toBe(PROJECT);
      await screen.frame();
      expect(asked()).toHaveLength(3);
      screen.destroy();
    },
  );

  test('asks again after the end of the work when the reply runs at the next message', async () => {
    const { screen, hold, setStatuses, used, asked, answer } = await open({ ses_1: MAIN }, RUNNING);
    await answer(0, { ses_1: MAIN });
    await answer(1, { ses_a: [unfinished('msg_step')] });
    hold({ ses_a: [user('msg_next')] });
    await screen.frame();
    await answer(2, { ses_a: [unfinished('msg_step')] });
    await screen.frame();
    expect(asked()).toHaveLength(3);
    setStatuses({});
    await screen.frame();
    expect(asked()).toHaveLength(4);
    await answer(3, { ses_a: [...DONE, user('msg_next')] });
    expect(await used()).toEqual(['docs @review']);
    screen.destroy();
  });

  test('asks again before the next older page when the work ends during a request', async () => {
    const older = history('ses_a', 450, load('plan', 1));
    const page = { ses_a: [...older, unfinished('msg_step')] };
    const all = { ses_a: [...older, ...DONE] };
    const { screen, setStatuses, requests, used, asked, answer } = await open(
      { ses_1: MAIN },
      RUNNING,
    );
    await answer(0, { ses_1: MAIN });
    await answer(1, page);
    setStatuses({});
    await answer(2, page);
    expect(requests.inputs[3]).toEqual({ sessionID: 'ses_a', limit: 200, order: 'desc' });
    await answer(3, all);
    await answer(4, all);
    expect(await used()).toEqual(['docs @review', 'plan @review']);
    expect(asked()).toHaveLength(5);
    screen.destroy();
  });

  // A crash of opencode can leave such a reply.
  test('sends no other request for a reply that never ends', async () => {
    const { screen, setStatuses, asked, answer } = await open({ ses_1: MAIN });
    const page = { ses_a: [unfinished('msg_step')] };
    await answer(0, { ses_1: MAIN });
    await answer(1, page);
    await screen.frame();
    expect(asked()).toHaveLength(2);
    // The next work of the subagent ends with no new message.
    setStatuses(RUNNING);
    await screen.frame();
    setStatuses({});
    await screen.frame();
    await answer(2, page);
    await screen.frame();
    expect(asked()).toHaveLength(3);
    screen.destroy();
  });

  test('sends no other request after a failed request', async () => {
    const { screen, fake, requests, hold, setStatuses, asked, answer } = await open(
      { ses_1: MAIN },
      RUNNING,
    );
    await answer(0, { ses_1: MAIN });
    await answer(1, { ses_a: [unfinished('msg_step')] });
    hold({ ses_a: [user('msg_next')] });
    await screen.frame();
    requests.fail(2);
    await screen.frame();
    setStatuses({});
    await screen.frame();
    expect(asked()).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('keeps the skill of a reply that ended before opencode dropped the messages', async () => {
    const { screen, hold, setStatuses, used, asked, answer } = await open(
      { ses_1: MAIN, ses_a: [unfinished('msg_step')] },
      RUNNING,
    );
    await answer(0, { ses_1: MAIN });
    await answer(1, { ses_a: [unfinished('msg_step')] });
    hold({ ses_a: DONE });
    setStatuses({});
    expect(await used()).toEqual(['docs @review']);
    expect(asked()).toHaveLength(2);
    hold({ ses_a: [] });
    await screen.frame();
    await answer(2, { ses_a: DONE });
    expect(await used()).toEqual(['docs @review']);
    expect(asked()).toHaveLength(3);
    screen.destroy();
  });
});
