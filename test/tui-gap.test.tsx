import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost, revertWith } from './fake-host.ts';
import { heldBackRequests } from './held-back.ts';
import { assistant, callReply, ended, pendingCall, tokens, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { NO_LIST } from './todo-rows.ts';

type Messages = ReadonlyArray<SessionMessage>;

// The number of messages that opencode holds after it dropped the messages of a session.
const HELD = 20;
const FIRST_PAGE = { sessionID: 'ses_1', limit: 200, order: 'desc' };

// The messages `msg_<from>` to `msg_<to - 1>`. `lists` gives the position of each completed `todowrite` call and the number
// of its items. Each other message is a user message.
const history = (
  from: number,
  to: number,
  lists: Readonly<Record<number, number>> = {},
): Messages =>
  Array.from({ length: to - from }, (_, offset) => {
    const index = from + offset;
    const size = lists[index];
    return size === undefined ? user(`msg_${index}`) : callReply(`msg_${index}`, pendingCall(size));
  });

// A turn with the TG `speed`.
const turn = (speed: number, index: number): Messages => {
  const created = index * 10_000;
  return [
    user(`msg_user_${index}`),
    assistant(
      `msg_step_${index}`,
      { created, firstToken: created + 1000, streamed: created + 2000, completed: created + 2000 },
      tokens(500, speed),
    ),
    { ...ended(created + 2000, 'succeeded'), id: `msg_idle_${index}` },
  ];
};

type Tabs = {
  readonly todo: Screen;
  readonly speed: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  readonly requests: ReturnType<typeof heldBackRequests>;
  readonly setHeld: (messages: Messages) => void;
  readonly setRevert: (messageID: string | undefined) => void;
  // Opens a different session tab.
  readonly leave: () => Promise<void>;
  readonly comeBack: () => Promise<void>;
  // opencode drops the messages of `ses_1` while a different tab is open. After the return, it reads the newest messages of `all`.
  readonly comeBackAfterDrop: (all: Messages) => Promise<void>;
  // The numbers in the title row of `Todo`, for example `0/3`.
  readonly numbers: () => Promise<string | undefined>;
};

// Draws the session `ses_1` with all of its messages `start`. The first request gets an answer or fails.
async function openTabs(
  start: Messages,
  todoTool = true,
  first: 'answer' | 'fail' = 'answer',
): Promise<Tabs> {
  const [sessionID, setSessionID] = createSignal('ses_1');
  const [held, setHeld] = createSignal<Messages>(start.slice(-HELD));
  const [revert, setRevert] = createSignal<string>();
  const requests = heldBackRequests();
  const fake = fakeHost({
    sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site' }),
    messages: () => ({ ses_1: held(), ses_2: history(0, 1, { 0: 9 }) }),
    reverts: () => ({ ses_1: revert() }),
    askTodoTool: () => Promise.resolve({ on: todoTool }),
    // The other session has no older messages.
    loadMessages: (input) =>
      input.sessionID === 'ses_1'
        ? requests.loadMessages(input)
        : Promise.resolve({ data: [], cursor: {} }),
  });
  const screen = await openSidebar(fake, fakeGit().git, { sessionID, width: 37 });
  const todo = onlyPlugin(screen, 'Todo');
  await screen.frame();
  if (first === 'answer') {
    requests.answer(0, start);
  } else {
    requests.fail(0);
  }
  await screen.frame();
  const show = async (id: string): Promise<void> => {
    setSessionID(id);
    await screen.frame();
  };
  return {
    todo,
    speed: onlyPlugin(screen, 'Speed'),
    fake,
    requests,
    setHeld: (messages) => {
      setHeld(messages);
    },
    setRevert: revertWith(fake, setRevert),
    leave: () => show('ses_2'),
    comeBack: () => show('ses_1'),
    comeBackAfterDrop: async (all) => {
      await show('ses_2');
      setHeld([]);
      await show('ses_1');
      setHeld(all.slice(-HELD));
      await screen.frame();
    },
    numbers: async () => (await todo.frame())[0]?.split(/ +/)[2],
  };
}

describe('the messages between the loaded and the held messages', () => {
  test('shows a todo list that is only in the gap after the return to a session', async () => {
    const all = history(0, 150, { 50: 2, 110: 3 });
    const { todo, requests, comeBackAfterDrop, numbers } = await openTabs(all.slice(0, 100));
    expect(await numbers()).toBe('0/2');
    await comeBackAfterDrop(all);
    expect(requests.inputs).toEqual([FIRST_PAGE, FIRST_PAGE]);
    requests.answer(1, all);
    expect(await numbers()).toBe('0/3');
    await todo.frame();
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  test('closes a gap of more than 200 messages with 2 pages, and sends no other request', async () => {
    const all = history(0, 450, { 50: 2, 120: 3 });
    const { todo, requests, comeBackAfterDrop, numbers } = await openTabs(all.slice(0, 100));
    await comeBackAfterDrop(all);
    requests.answer(1, all);
    expect(await numbers()).toBe('0/2');
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs.slice(1)).toEqual([
      FIRST_PAGE,
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_250' },
    ]);
    todo.destroy();
  });

  test('shows the turns of the gap in the chart of Speed, each turn 1 time and in sequence', async () => {
    const start = turn(10, 0);
    const all = [...start, ...turn(40, 1), ...turn(10, 2), ...history(0, 30), ...turn(40, 3)];
    const { speed, requests, setHeld, comeBackAfterDrop } = await openTabs(start);
    const chart = async (): Promise<ReadonlyArray<string>> => (await speed.frame()).slice(5);
    await comeBackAfterDrop(all);
    requests.answer(1, all);
    const bars = [
      '   █ █                             40',
      '   █ █',
      '  ▁█▁█                             10',
    ];
    expect(await chart()).toEqual(bars);
    // The user scrolled up into the closed gap.
    setHeld(all.slice(4));
    expect(await chart()).toEqual(bars);
    expect(requests.inputs).toHaveLength(2);
    speed.destroy();
  });

  test('shows each turn that showed live 1 time after a failed request', async () => {
    const start = turn(10, 0);
    const live = [...start, ...turn(40, 1), ...turn(10, 2)];
    const all = [...live, ...history(0, 30), ...turn(40, 3)];
    const { speed, fake, requests, setHeld, comeBackAfterDrop } = await openTabs(start);
    const chart = async (): Promise<ReadonlyArray<string>> => (await speed.frame()).slice(5);
    setHeld(live);
    await speed.frame();
    await comeBackAfterDrop(all);
    const bars = [
      '   █ █                             40',
      '   █ █',
      '  ▁█▁█                             10',
    ];
    expect(await chart()).toEqual(bars);
    requests.fail(1);
    expect(await chart()).toEqual(bars);
    // The user scrolls up to the messages that showed live.
    setHeld(all.slice(4));
    expect(await chart()).toEqual(bars);
    await comeBackAfterDrop(all);
    requests.answer(2, all);
    expect(await chart()).toEqual(bars);
    expect(requests.inputs).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    speed.destroy();
  });

  test('loads all messages of a session that was empty at its first request', async () => {
    const all = history(0, 60, { 10: 3 });
    const { todo, requests, setHeld, comeBackAfterDrop, numbers } = await openTabs([]);
    setHeld(all.slice(0, 5));
    await todo.frame();
    setHeld(all);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(1);
    await comeBackAfterDrop(all);
    requests.answer(1, all);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  test('keeps a complete history complete', async () => {
    const all = history(0, 350);
    const { todo, requests, comeBackAfterDrop } = await openTabs(all.slice(0, 50), false);
    const off = ['▼ Todo:', '', '  todowrite is off'];
    expect(await todo.frame()).toEqual(off);
    await comeBackAfterDrop(all);
    expect(await todo.frame()).toEqual(NO_LIST);
    requests.answer(1, all);
    expect(await todo.frame()).toEqual(NO_LIST);
    requests.answer(2, all);
    expect(await todo.frame()).toEqual(off);
    expect(requests.inputs).toHaveLength(3);
    todo.destroy();
  });

  test('closes a gap before the next older page, and then continues at the oldest message', async () => {
    const all = history(0, 550, { 150: 4, 520: 3 });
    const { todo, requests, comeBackAfterDrop, numbers } = await openTabs(all.slice(0, 500));
    await comeBackAfterDrop(all);
    // The Plugin sent this request before the user left the session.
    requests.answer(1, all);
    expect(await numbers()).toBe('0/4');
    expect(requests.inputs[2]).toEqual(FIRST_PAGE);
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    requests.answer(3, all);
    await todo.frame();
    expect(requests.inputs[3]).toEqual({ sessionID: 'ses_1', limit: 200, cursor: 'next:msg_100' });
    expect(requests.inputs).toHaveLength(4);
    todo.destroy();
  });

  test.each([
    ['holds all of its messages', 40, false],
    ['holds the newest 20 messages, and some of them are in the pages', 110, true],
    ['holds the newest 20 messages, and they start directly after the pages', 120, true],
  ])('sends no request after the return when opencode %s', async (_case, count, drops) => {
    const all = history(0, count, { 5: 2 });
    const { todo, requests, setHeld, leave, comeBack, comeBackAfterDrop, numbers } = await openTabs(
      all.slice(0, 100),
    );
    setHeld(all.slice(Math.min(count, 100) - HELD));
    await todo.frame();
    if (drops) {
      await comeBackAfterDrop(all);
    } else {
      await leave();
      await comeBack();
    }
    expect(await numbers()).toBe('0/2');
    expect(requests.inputs).toHaveLength(1);
    todo.destroy();
  });

  test.each([
    ['first', 0, '0/2'],
    ['second', 1, '0/3'],
  ])(
    'keeps the loaded messages after a failed %s request, with no toast',
    async (_case, answered, expected) => {
      const all = history(0, 450, { 50: 2, 300: 3 });
      const { todo, fake, requests, leave, comeBack, comeBackAfterDrop, numbers } = await openTabs(
        all.slice(0, 100),
      );
      await comeBackAfterDrop(all);
      if (answered === 1) {
        requests.answer(1, all);
        await todo.frame();
      }
      requests.fail(answered + 1);
      expect(await numbers()).toBe(expected);
      await leave();
      await comeBack();
      expect(await numbers()).toBe(expected);
      expect(requests.inputs).toHaveLength(answered + 2);
      expect(fake.toasts).toEqual([]);
      todo.destroy();
    },
  );

  test('closes a later gap after a failed request for an older page, and does not ask for that page again', async () => {
    const all = history(0, 550, { 520: 3 });
    const { todo, fake, requests, comeBackAfterDrop, numbers } = await openTabs(all.slice(0, 500));
    requests.fail(1);
    await todo.frame();
    await comeBackAfterDrop(all);
    expect(requests.inputs.slice(2)).toEqual([FIRST_PAGE]);
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    await todo.frame();
    expect(requests.inputs).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    todo.destroy();
  });

  test('sends 1 request after the next drop when the request for a gap failed', async () => {
    const all = history(0, 200, { 110: 3 });
    const { todo, fake, requests, setHeld, comeBackAfterDrop, numbers } = await openTabs(
      all.slice(0, 100),
    );
    await comeBackAfterDrop(all.slice(0, 150));
    requests.fail(1);
    await todo.frame();
    // The user scrolls up, and new messages arrive.
    setHeld(all.slice(125, 152));
    expect(await numbers()).toBeUndefined();
    expect(requests.inputs).toHaveLength(2);
    await comeBackAfterDrop(all);
    expect(requests.inputs).toHaveLength(3);
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(3);
    expect(fake.toasts).toEqual([]);
    todo.destroy();
  });

  test('keeps a complete history complete after a failed request for a gap', async () => {
    const all = history(0, 200);
    const { todo, requests, comeBackAfterDrop } = await openTabs(all.slice(0, 100), false);
    await comeBackAfterDrop(all.slice(0, 150));
    requests.fail(1);
    expect(await todo.frame()).toEqual(NO_LIST);
    await comeBackAfterDrop(all);
    requests.answer(2, all);
    expect(await todo.frame()).toEqual(['▼ Todo:', '', '  todowrite is off']);
    todo.destroy();
  });

  test('loads only the newest page after a failed first request and a drop', async () => {
    const all = history(0, 500, { 50: 2, 350: 3 });
    const { todo, requests, setHeld, comeBackAfterDrop, numbers } = await openTabs(
      all.slice(0, 400),
      true,
      'fail',
    );
    setHeld(all.slice(380, 410));
    await todo.frame();
    expect(requests.inputs).toHaveLength(1);
    await comeBackAfterDrop(all);
    expect(requests.inputs).toEqual([FIRST_PAGE, FIRST_PAGE]);
    requests.answer(1, all);
    expect(await numbers()).toBe('0/3');
    await todo.frame();
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  test('keeps a late result in its session', async () => {
    const all = history(0, 150, { 50: 2, 110: 3 });
    const { todo, requests, leave, comeBack, comeBackAfterDrop, numbers } = await openTabs(
      all.slice(0, 100),
    );
    await comeBackAfterDrop(all);
    await leave();
    requests.answer(1, all);
    expect(await numbers()).toBe('0/9');
    await comeBack();
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  test('sends no other request when the user scrolls up to the loaded messages', async () => {
    const all = history(0, 450, { 120: 3 });
    const { todo, requests, setHeld, comeBackAfterDrop, numbers } = await openTabs(
      all.slice(0, 100),
    );
    await comeBackAfterDrop(all);
    setHeld(all.slice(90));
    await todo.frame();
    requests.answer(1, all);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  // opencode keeps such a prompt when it drops the other messages.
  test('sends 1 request when opencode holds only a prompt that the server does not have', async () => {
    const all = history(0, 100, { 50: 2 });
    const { todo, requests, setHeld, comeBackAfterDrop, numbers } = await openTabs(all);
    await comeBackAfterDrop([user('msg_local')]);
    requests.answer(1, all);
    expect(await numbers()).toBe('0/2');
    setHeld([user('msg_local'), user('msg_local_2')]);
    expect(await numbers()).toBe('0/2');
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  test('sends no request after the Plugin stops', async () => {
    const all = history(0, 450);
    const { todo, requests, comeBackAfterDrop } = await openTabs(all.slice(0, 100));
    await comeBackAfterDrop(all);
    todo.release();
    requests.answer(1, all);
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });
});

describe('a completed revert and a gap', () => {
  const NEW_TURN = [user('msg_new')];

  // The server and opencode remove the message `to` and all messages after it. Then the new prompt arrives.
  const complete = async (
    { todo, fake, setHeld, setRevert }: Tabs,
    to: string,
    left: Messages,
  ): Promise<void> => {
    setRevert(undefined);
    setHeld(left);
    fake.completeRevert({ sessionID: 'ses_1', to });
    await todo.frame();
    setHeld([...left, ...NEW_TURN]);
    await todo.frame();
  };

  test('sends no request for a revert after a failed request for a gap', async () => {
    const all = history(0, 150, { 50: 2 });
    const tabs = await openTabs(all.slice(0, 100));
    const { todo, requests, setRevert, comeBackAfterDrop, numbers } = tabs;
    await comeBackAfterDrop(all);
    requests.fail(1);
    await todo.frame();
    setRevert('msg_130');
    await complete(tabs, 'msg_130', []);
    expect(await numbers()).toBe('0/2');
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  test('sends no request after the revert, and closes a later gap', async () => {
    const all = history(0, 100, { 50: 2, 90: 4 });
    const tabs = await openTabs(all);
    const { todo, requests, setRevert, leave, comeBack, comeBackAfterDrop, numbers } = tabs;
    setRevert('msg_80');
    await complete(tabs, 'msg_80', []);
    expect(await numbers()).toBe('0/2');
    await leave();
    await comeBack();
    expect(await numbers()).toBe('0/2');
    expect(requests.inputs).toHaveLength(1);
    const later = [...all.slice(0, 80), ...NEW_TURN, ...history(100, 150, { 110: 3 })];
    await comeBackAfterDrop(later);
    expect(requests.inputs).toHaveLength(2);
    requests.answer(1, later);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(2);
    todo.destroy();
  });

  // The gap has the messages 100 to 429. The first page after the return has the messages from 250.
  test.each([
    ['a held message', 440, 0, '0/3'],
    ['a held message, after the first page', 440, 1, '0/3'],
    ['a message of the first page', 300, 1, '0/3'],
    ['a message of the gap', 200, 0, '0/3'],
    ['a message of the gap, after the first page', 200, 1, '0/3'],
    ['a loaded message', 60, 0, '0/2'],
    ['a loaded message, after the first page', 60, 1, '0/2'],
  ])(
    'does not show the removed messages after a revert to %s',
    async (_case, to, answered, expected) => {
      const all = history(0, 450, { 50: 2, 120: 3, [Math.max(to, 100) + 5]: 5 });
      const tabs = await openTabs(all.slice(0, 100));
      const { todo, requests, setRevert, comeBackAfterDrop, numbers } = tabs;
      await comeBackAfterDrop(all);
      if (answered === 1) {
        requests.answer(1, all);
        await todo.frame();
      }
      setRevert(`msg_${to}`);
      await todo.frame();
      const sent = requests.inputs.length;
      await complete(tabs, `msg_${to}`, all.slice(430, Math.max(to, 430)));
      const left = [...all.slice(0, to), ...NEW_TURN];
      // This result is from before the revert.
      requests.answer(answered + 1, all);
      await todo.frame();
      expect(await numbers()).not.toBe('0/5');
      for (let index = sent; index < requests.inputs.length; index += 1) {
        requests.answer(index, left);
        await todo.frame();
      }
      expect(await numbers()).toBe(expected);
      todo.destroy();
    },
  );
});
