import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost, revertWith } from './fake-host.ts';
import { heldBackRequests } from './held-back.ts';
import { callReply, pendingCall, skillCall, skillPrompt, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

type Messages = ReadonlyArray<SessionMessage>;

// The number of messages that opencode holds after a resume.
const HELD = 20;
const FIRST_PAGE = { sessionID: 'ses_1', limit: 200, order: 'desc' };
const NO_SKILLS = ['▼ Skills:                           0', '', '  no skills used yet'];

// A history of `count` messages with the ids `msg_0`, `msg_1`, and so on. `skills` gives the position of each completed
// `skill` call. The last message has a todo list, so only `Skills` needs an older page. Each other message is a user message.
const history = (
  count: number,
  skills: Readonly<Record<number, string>> = {},
  hasTodos = true,
): Messages =>
  Array.from({ length: count }, (_, index) => {
    const id = skills[index];
    if (hasTodos && index === count - 1) {
      return callReply(`msg_${index}`, pendingCall(1));
    }
    return id === undefined
      ? user(`msg_${index}`)
      : callReply(`msg_${index}`, skillCall(id, { created: index }));
  });

type Resumed = {
  readonly screen: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  readonly requests: ReturnType<typeof heldBackRequests>;
  readonly setHeld: (messages: Messages) => void;
  readonly setRevert: (messageID: string | undefined) => void;
  // Opens the tab of a session.
  readonly show: (sessionID: string) => Promise<void>;
  // The names of the used skills on the screen, from the top to the bottom.
  readonly names: () => Promise<ReadonlyArray<string>>;
};

const namesIn = (rows: ReadonlyArray<string>): ReadonlyArray<string> =>
  rows.slice(2).flatMap((row) => /^ {2}\S+ {2}(\S+)/u.exec(row)?.[1] ?? []);

// Draws the Sidebar after a resume. opencode holds only the messages `start` of `ses_1`. The messages of `ses_2` are `other`.
async function openResumed(start: Messages, other: Messages = []): Promise<Resumed> {
  const [sessionID, setSessionID] = createSignal('ses_1');
  const [held, setHeld] = createSignal(start);
  const [revert, setRevert] = createSignal<string>();
  const requests = heldBackRequests();
  const fake = fakeHost({
    sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site' }),
    messages: () => ({ ses_1: held(), ses_2: other.slice(-HELD) }),
    reverts: () => ({ ses_1: revert() }),
    loadMessages: requests.loadMessages,
  });
  const sidebar = await openSidebar(fake, fakeGit().git, { sessionID, width: 37 });
  const screen = onlyPlugin(sidebar, 'Skills');
  await screen.frame();
  return {
    screen,
    fake,
    requests,
    setHeld: (messages) => {
      setHeld(messages);
    },
    setRevert: revertWith(fake, setRevert),
    show: async (id) => {
      setSessionID(id);
      await screen.frame();
    },
    names: async () => namesIn(await screen.frame()),
  };
}

describe('the used skills in the older messages after a resume', () => {
  test('shows a skill of the oldest of 3 pages, and shows the known skills until then', async () => {
    const all = history(500, { 50: 'docs', 350: 'plan', 490: 'commit' });
    const { screen, requests, names } = await openResumed(all.slice(-HELD));
    expect(await names()).toEqual(['commit']);
    requests.answer(0, all);
    expect(await names()).toEqual(['commit', 'plan']);
    requests.answer(1, all);
    expect(await names()).toEqual(['commit', 'plan']);
    requests.answer(2, all);
    expect(await names()).toEqual(['commit', 'plan', 'docs']);
    expect((await screen.frame())[0]).toMatch(/ 3$/);
    expect(requests.inputs).toEqual([
      FIRST_PAGE,
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_300' },
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_100' },
    ]);
    screen.destroy();
  });

  test('sends 3 requests also when Todo needs an older page', async () => {
    const all = history(500, { 50: 'docs' }, false);
    const { screen, requests, names } = await openResumed(all.slice(-HELD));
    expect(await screen.frame()).toEqual(NO_SKILLS);
    for (const index of [0, 1, 2]) {
      requests.answer(index, all);
      await screen.frame();
    }
    expect(await names()).toEqual(['docs']);
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });

  test.each([
    ['first', 0, ['commit']],
    ['second', 1, ['commit', 'plan']],
  ])(
    'keeps the known skills after a failed %s request, with no toast',
    async (_case, failed, expected) => {
      const all = history(700, { 150: 'docs', 550: 'plan', 690: 'commit' });
      const { screen, fake, requests, setHeld, names } = await openResumed(all.slice(-HELD));
      if (failed === 1) {
        requests.answer(0, all);
        await screen.frame();
      }
      requests.fail(failed);
      expect(await names()).toEqual(expected);
      // A new message sends no other request.
      setHeld([...all.slice(-HELD), user('msg_new')]);
      expect(await names()).toEqual(expected);
      expect(requests.inputs).toHaveLength(failed + 1);
      expect(fake.toasts).toEqual([]);
      screen.destroy();
    },
  );

  test('moves the row of a skill when an older page has an earlier load', async () => {
    const all = history(300, { 50: 'commit', 150: 'plan', 290: 'commit' });
    const { screen, requests, names } = await openResumed(all.slice(-HELD));
    requests.answer(0, all);
    expect(await names()).toEqual(['commit', 'plan']);
    requests.answer(1, all);
    expect(await names()).toEqual(['plan', 'commit']);
    screen.destroy();
  });

  test('continues while folded, and shows the counts in the title row', async () => {
    const all = history(500, { 50: 'docs', 350: 'plan' });
    const { screen, requests } = await openResumed(all.slice(-HELD));
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Skills:']);
    for (const index of [0, 1, 2]) {
      requests.answer(index, all);
      await screen.frame();
    }
    expect((await screen.frame())[0]).toMatch(/^▶\uFE0E Skills: +\S+ {2}2$/u);
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });

  test('keeps the pages and the late results of each session in that session', async () => {
    const first = history(300, { 50: 'docs' });
    const second = history(150, { 20: 'plan' });
    const { screen, requests, show, names } = await openResumed(first.slice(-HELD), second);
    requests.answer(0, first);
    await screen.frame();
    await show('ses_2');
    // This is the last page of the first session.
    requests.answer(1, first);
    expect(await screen.frame()).toEqual(NO_SKILLS);
    requests.answer(2, second);
    expect(await names()).toEqual(['plan']);
    await show('ses_1');
    expect(await names()).toEqual(['docs']);
    await show('ses_2');
    expect(await names()).toEqual(['plan']);
    expect(requests.inputs.map((input) => input.sessionID)).toEqual(['ses_1', 'ses_1', 'ses_2']);
    screen.destroy();
  });

  test('shows the skills from before a compaction', async () => {
    const messages = history(300, { 50: 'docs', 150: 'plan' });
    const all = messages.with(290, { id: 'msg_290', type: 'compaction', status: 'completed' });
    const { screen, requests, names } = await openResumed(all.slice(-HELD));
    requests.answer(0, all);
    await screen.frame();
    requests.answer(1, all);
    expect(await names()).toEqual(['plan', 'docs']);
    screen.destroy();
  });

  test('shows each used skill after opencode dropped the messages of the session', async () => {
    const all = history(450, { 10: 'docs', 90: 'plan', 200: 'commit', 440: 'report' });
    const start = all.slice(0, 100);
    const { screen, requests, setHeld, show, names } = await openResumed(start.slice(-HELD));
    requests.answer(0, start);
    expect(await names()).toEqual(['plan', 'docs']);
    await show('ses_2');
    requests.answer(1, []);
    setHeld([]);
    await show('ses_1');
    expect(await names()).toEqual(['plan', 'docs']);
    setHeld(all.slice(-HELD));
    expect(await names()).toEqual(['report', 'plan', 'docs']);
    requests.answer(2, all);
    await screen.frame();
    requests.answer(3, all);
    expect(await names()).toEqual(['report', 'commit', 'plan', 'docs']);
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });
});

describe('a skill that showed live before opencode dropped the messages', () => {
  test('stays after a failed request, with no toast and no other request', async () => {
    const all = history(160, { 10: 'docs', 105: 'plan', 150: 'commit' });
    const { screen, fake, requests, setHeld, show, names } = await openResumed(all.slice(80, 100));
    requests.answer(0, all.slice(0, 100));
    await screen.frame();
    setHeld(all.slice(80, 110));
    expect(await names()).toEqual(['plan', 'docs']);
    await show('ses_2');
    requests.answer(1, []);
    setHeld([]);
    await show('ses_1');
    setHeld(all.slice(-HELD));
    expect(await names()).toEqual(['commit', 'plan', 'docs']);
    requests.fail(2);
    expect(await names()).toEqual(['commit', 'plan', 'docs']);
    await screen.frame();
    expect(requests.inputs).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  // The messages of `ses_1` when the user comes back. The first page has the messages 0 to 99, and `docs` is in it.
  const ALL = history(160, {
    10: 'docs',
    105: 'plan',
    109: 'triage',
    120: 'report',
    150: 'commit',
  });

  // Shows `plan` and `triage` live. Then the user opens a different tab, and opencode drops the messages.
  const openDropped = async (first: 'answer' | 'fail' = 'answer'): Promise<Resumed> => {
    const resumed = await openResumed(ALL.slice(80, 100));
    const { screen, requests, setHeld, show } = resumed;
    if (first === 'answer') {
      requests.answer(0, ALL.slice(0, 100));
    } else {
      requests.fail(0);
    }
    await screen.frame();
    setHeld(ALL.slice(80, 110));
    await screen.frame();
    await show('ses_2');
    requests.answer(1, []);
    setHeld([]);
    await show('ses_1');
    setHeld(ALL.slice(-HELD));
    await screen.frame();
    return resumed;
  };
  const KNOWN = ['commit', 'triage', 'plan', 'docs'];

  test('stays through 2 failed requests, and a good request then closes the gap', async () => {
    const { screen, fake, requests, setHeld, show, names } = await openDropped();
    const later = [...ALL, ...Array.from({ length: 30 }, (_, index) => user(`msg_later_${index}`))];
    const dropAgain = async (): Promise<void> => {
      await show('ses_2');
      setHeld([]);
      await show('ses_1');
      setHeld(later.slice(-HELD));
      await screen.frame();
    };
    requests.fail(2);
    await screen.frame();
    await dropAgain();
    requests.fail(3);
    expect(await names()).toEqual(KNOWN);
    await dropAgain();
    requests.answer(4, later);
    expect((await screen.frame())[0]).toMatch(/ 5$/);
    await screen.frame();
    expect(requests.inputs).toHaveLength(5);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('stays when the user scrolls up into the gap after a failed request', async () => {
    const { screen, requests, setHeld, names } = await openDropped();
    requests.fail(2);
    await screen.frame();
    setHeld(ALL.slice(125));
    expect(await names()).toEqual(KNOWN);
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });

  test('stays when the first request failed and the next request is good', async () => {
    const { screen, requests, setHeld, show, names } = await openDropped('fail');
    expect(await names()).toEqual(['commit', 'triage', 'plan']);
    requests.fail(2);
    await screen.frame();
    await show('ses_2');
    setHeld([]);
    const later = [
      ...ALL,
      ...Array.from({ length: 190 }, (_, index) => user(`msg_later_${index}`)),
    ];
    await show('ses_1');
    setHeld(later.slice(-HELD));
    await screen.frame();
    requests.answer(3, later);
    // The page starts after `plan` and `triage`.
    expect(await names()).toEqual(['commit', 'triage', 'plan']);
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });

  test('stays after a failed first request and a revert while a different tab was open', async () => {
    const { screen, fake, requests, setHeld, setRevert, show, names } = await openResumed(
      ALL.slice(80, 100),
    );
    requests.fail(0);
    setHeld(ALL.slice(80, 110));
    await screen.frame();
    await show('ses_2');
    requests.answer(1, []);
    // A different client continues the session, and then reverts the message 115.
    setHeld(ALL.slice(80, 119));
    setRevert('msg_115');
    await screen.frame();
    setRevert(undefined);
    setHeld([...ALL.slice(80, 115), user('msg_new')]);
    fake.completeRevert({ sessionID: 'ses_1', to: 'msg_115' });
    setHeld([]);
    await show('ses_1');
    setHeld(Array.from({ length: HELD }, (_, index) => user(`msg_later_${index}`)));
    await screen.frame();
    expect(await names()).toEqual(['triage', 'plan']);
    expect(requests.inputs).toHaveLength(2);
    screen.destroy();
  });

  test.each([
    ['first request', 'fail', ['plan']],
    ['request for a gap', 'answer', ['plan', 'docs']],
  ] as const)(
    'does not come back after a completed revert when the %s failed',
    async (_case, first, expected) => {
      const { screen, fake, requests, setHeld, setRevert, show, names } = await openDropped(first);
      requests.fail(2);
      await screen.frame();
      // The user scrolls up to the message and starts a revert. `triage` is after the message.
      setHeld(ALL.slice(100));
      await screen.frame();
      setRevert('msg_107');
      expect(await names()).toEqual(expected);
      setRevert(undefined);
      setHeld(ALL.slice(100, 107));
      fake.completeRevert({ sessionID: 'ses_1', to: 'msg_107' });
      setHeld([...ALL.slice(100, 107), user('msg_new')]);
      expect(await names()).toEqual(expected);
      await show('ses_2');
      setHeld([]);
      await show('ses_1');
      expect(await names()).toEqual(expected);
      expect(fake.toasts).toEqual([]);
      screen.destroy();
    },
  );
});

describe('the used skills in the older messages and a revert', () => {
  test('hides the skills after a reverted message of an older page, and does not show them after a new prompt', async () => {
    const all = history(500, { 50: 'docs', 150: 'plan', 350: 'commit', 490: 'report' });
    const { screen, fake, requests, setHeld, setRevert, names } = await openResumed(
      all.slice(-HELD),
    );
    for (const index of [0, 1, 2]) {
      requests.answer(index, all);
      await screen.frame();
    }
    const every = ['report', 'commit', 'plan', 'docs'];
    expect(await names()).toEqual(every);
    setRevert('msg_120');
    expect(await names()).toEqual(['docs']);
    setRevert(undefined);
    expect(await names()).toEqual(every);
    setRevert('msg_120');
    await screen.frame();
    // The new prompt completes the revert.
    setRevert(undefined);
    setHeld([user('msg_new')]);
    fake.completeRevert({ sessionID: 'ses_1', to: 'msg_120' });
    expect(await names()).toEqual(['docs']);
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });

  test('does not show the removed skills when the new prompt comes during a request', async () => {
    const all = history(500, { 50: 'docs', 150: 'plan', 350: 'commit' });
    const { screen, fake, requests, setHeld, setRevert, names } = await openResumed(
      all.slice(-HELD),
    );
    requests.answer(0, all);
    expect(await names()).toEqual(['commit']);
    setRevert('msg_120');
    expect(await screen.frame()).toEqual(NO_SKILLS);
    setRevert(undefined);
    setHeld([user('msg_new')]);
    fake.completeRevert({ sessionID: 'ses_1', to: 'msg_120' });
    await screen.frame();
    // This result is from before the new prompt.
    requests.answer(1, all);
    expect(await screen.frame()).toEqual(NO_SKILLS);
    requests.answer(2, [...all.slice(0, 120), user('msg_new')]);
    expect(await names()).toEqual(['docs']);
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });
});

describe('the data that the Plugin keeps of the older messages', () => {
  const FOLDER = '/srv/app/.opencode/skills';

  test('shows the source of a skill from each place that a message can have a skill in', async () => {
    const text = (id: string): string =>
      `Read this.\nBase directory for this skill: /old\nBase directory for this skill: ${FOLDER}/${id}\nEnd.`;
    const all: Messages = [
      callReply('msg_1', skillCall('docs', { created: 1, name: 'Docs', directory: FOLDER })),
      skillPrompt('msg_2', 2, { id: 'plan', name: 'Plan', text: text('plan') }),
      {
        id: 'msg_3',
        type: 'skill',
        time: { created: 3 },
        skill: 'commit',
        name: 'Commit',
        text: text('commit'),
      },
      user('msg_4'),
    ];
    const { screen, requests } = await openResumed(all.slice(-1));
    requests.answer(0, all);
    const rows = await screen.frame();
    expect(rows.slice(2).map((row) => row.trim().split(/ +/).slice(1))).toEqual([
      ['Commit', 'project'],
      ['Plan', 'project'],
      ['Docs', 'project'],
    ]);
    screen.destroy();
  });

  test('does not keep the results of the tools', async () => {
    setFlagsFromString('--expose_gc');
    const collectGarbage: () => void = runInNewContext('gc');
    const results: Array<WeakRef<object>> = [];
    // A reply with a call that has a result, as the server and opencode give it.
    const withResult = (id: string, skillID: string): SessionMessage => {
      const call = skillCall(skillID);
      const content = [{ type: 'text', text: 'The text of the result' }];
      results.push(new WeakRef(content));
      const state = { ...call.state, content };
      return callReply(id, { ...call, state });
    };
    const [held, setHeld] = createSignal<Messages>([withResult('msg_2', 'plan')]);
    const fake = fakeHost({
      messages: () => ({ ses_1: held() }),
      loadMessages: () =>
        Promise.resolve({
          data: [withResult('msg_2', 'plan'), withResult('msg_1', 'docs')],
          cursor: {},
        }),
    });
    const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: 37 }), 'Skills');
    await screen.frame();
    // opencode drops the messages of the session.
    setHeld([]);
    expect(namesIn(await screen.frame())).toEqual(['plan', 'docs']);
    collectGarbage();
    expect(results.map((result) => result.deref())).toEqual([undefined, undefined, undefined]);
    screen.destroy();
  });
});
