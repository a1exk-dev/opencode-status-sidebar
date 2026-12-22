import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { heldBackRequests } from './held-back.ts';
import { callReply, pendingCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { NO_LIST } from './todo-rows.ts';

type Messages = ReadonlyArray<SessionMessage>;

// The number of messages that opencode holds after a resume.
const HELD = 20;
const FIRST_PAGE = { sessionID: 'ses_1', limit: 200, order: 'desc' };

// A history of `count` user messages with the ids `msg_0`, `msg_1`, and so on. `lists` gives the position of each completed
// `todowrite` call and the number of its items. All of the items are pending.
const history = (count: number, lists: Readonly<Record<number, number>> = {}): Messages =>
  Array.from({ length: count }, (_, index) => {
    const size = lists[index];
    return size === undefined ? user(`msg_${index}`) : callReply(`msg_${index}`, pendingCall(size));
  });

type Resumed = {
  readonly screen: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  readonly requests: ReturnType<typeof heldBackRequests>;
  readonly setHeld: (messages: Messages) => void;
  readonly setRevert: (messageID: string | undefined) => void;
  // The numbers in the title row, for example `0/3`. It is undefined when the title row has no numbers.
  readonly numbers: () => Promise<string | undefined>;
};

// Draws the Sidebar after a resume. opencode holds only the messages `start`.
async function openResumed(start: Messages): Promise<Resumed> {
  const [held, setHeld] = createSignal(start);
  const [revert, setRevert] = createSignal<string>();
  const requests = heldBackRequests();
  const fake = fakeHost({
    messages: () => ({ ses_1: held() }),
    reverts: () => ({ ses_1: revert() }),
    loadMessages: requests.loadMessages,
  });
  const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: 37 }), 'Todo');
  return {
    screen,
    fake,
    requests,
    setHeld: (messages) => {
      setHeld(messages);
    },
    setRevert: (messageID) => {
      setRevert(messageID);
      if (messageID !== undefined) {
        fake.stageRevert({ sessionID: 'ses_1', revert: { messageID } });
      }
    },
    numbers: async () => (await screen.frame())[0]?.split(/ +/)[2],
  };
}

// `Skills` loads the full history, so the Plugin also sends the requests after the page with the list.
describe('the todo list in the older messages after a resume', () => {
  test('finds the list in the third page, with the cursor of the previous page', async () => {
    const all = history(700, { 150: 3 });
    const { screen, requests, numbers } = await openResumed(all.slice(-HELD));
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(0, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(1, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toEqual([
      FIRST_PAGE,
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_500' },
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_300' },
      { sessionID: 'ses_1', limit: 200, cursor: 'next:msg_100' },
    ]);
    screen.destroy();
  });

  test('finds the list in the first page, and keeps it when an older page has a different list', async () => {
    const all = history(700, { 350: 3, 550: 2 });
    const { screen, requests, numbers } = await openResumed(all.slice(-HELD));
    await screen.frame();
    requests.answer(0, all);
    expect(await numbers()).toBe('0/2');
    requests.answer(1, all);
    expect(await numbers()).toBe('0/2');
    screen.destroy();
  });

  test('shows the list that opencode holds, not an older list', async () => {
    const all = history(700, { 550: 2, 690: 4 });
    const { screen, requests, numbers } = await openResumed(all.slice(-HELD));
    expect(await numbers()).toBe('0/4');
    requests.answer(0, all);
    expect(await numbers()).toBe('0/4');
    screen.destroy();
  });

  test.each([
    ['1 page', 199, 1],
    ['2 pages', 399, 2],
    // The second page is full, so only the empty third page tells that no older message exists.
    ['2 full pages', 400, 3],
  ])('stops at the start of a session of %s with no list', async (_case, count, requestCount) => {
    const all = history(count);
    const { screen, requests } = await openResumed(all.slice(-HELD));
    await screen.frame();
    for (let index = 0; index < requestCount; index += 1) {
      requests.answer(index, all);
      expect(await screen.frame()).toEqual(NO_LIST);
    }
    expect(requests.inputs).toHaveLength(requestCount);
    screen.destroy();
  });

  test('does not show the list before a cleared list', async () => {
    const all = history(700, { 350: 3, 550: 0 });
    const { screen, requests } = await openResumed(all.slice(-HELD));
    await screen.frame();
    requests.answer(0, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(1, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    screen.destroy();
  });

  test.each([
    ['first', 0],
    ['second', 1],
  ])('shows no tasks yet and no toast after a failed %s request', async (_case, failed) => {
    const all = history(700, { 100: 3 });
    const { screen, fake, requests, setHeld, numbers } = await openResumed(all.slice(-HELD));
    await screen.frame();
    for (let index = 0; index < failed; index += 1) {
      requests.answer(index, all);
      await screen.frame();
    }
    requests.fail(failed);
    expect(await screen.frame()).toEqual(NO_LIST);
    setHeld([...all.slice(-HELD), user('msg_new')]);
    expect(await screen.frame()).toEqual(NO_LIST);
    expect(requests.inputs).toHaveLength(failed + 1);
    expect(fake.toasts).toEqual([]);
    // A new list of the agent shows as usual.
    setHeld([...all.slice(-HELD), ...history(1, { 0: 5 })]);
    expect(await numbers()).toBe('0/5');
    screen.destroy();
  });

  test('continues the search while folded, and shows the counts in the title row', async () => {
    const all = history(700, { 150: 3 });
    const { screen, requests } = await openResumed(all.slice(-HELD));
    await screen.frame();
    await screen.click(0, 0);
    for (const index of [0, 1, 2]) {
      expect(await screen.frame()).toEqual(['▶\uFE0E Todo:']);
      requests.answer(index, all);
    }
    expect((await screen.frame())[0]).toMatch(/^▶\uFE0E Todo: +\u{F0130} {2}3$/u);
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });

  test('keeps the pages and the late results of each session in that session', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const first = history(500, { 250: 3 });
    const second = history(300, { 50: 2 });
    const requests = heldBackRequests();
    const fake = fakeHost({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site' }),
      messages: () => ({ ses_1: first.slice(-HELD), ses_2: second.slice(-HELD) }),
      loadMessages: requests.loadMessages,
    });
    const screen = onlyPlugin(
      await openSidebar(fake, fakeGit().git, { sessionID, width: 37 }),
      'Todo',
    );
    await screen.frame();
    requests.answer(0, first);
    await screen.frame();
    setSessionID('ses_2');
    await screen.frame();
    // This is the second page of the first session.
    requests.answer(1, first);
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(2, second);
    await screen.frame();
    requests.answer(3, second);
    expect((await screen.frame())[0]).toMatch(/ 0\/2$/);
    setSessionID('ses_1');
    expect((await screen.frame())[0]).toMatch(/ 0\/3$/);
    setSessionID('ses_2');
    expect((await screen.frame())[0]).toMatch(/ 0\/2$/);
    expect(requests.inputs.map((input) => input.sessionID)).toEqual([
      'ses_1',
      'ses_1',
      'ses_2',
      'ses_2',
      'ses_1',
    ]);
    screen.destroy();
  });

  test('continues the search for a revert to a message before the list, and shows the newer list after the cancel', async () => {
    const all = history(700, { 150: 3, 550: 2 });
    const { screen, requests, setRevert, numbers } = await openResumed(all.slice(-HELD));
    await screen.frame();
    requests.answer(0, all);
    expect(await numbers()).toBe('0/2');
    // The second page has the first reverted message, and the third page has the older list.
    setRevert('msg_400');
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(1, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    setRevert(undefined);
    expect(await numbers()).toBe('0/2');
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });
});

// A new prompt completes the revert: the server and opencode remove the message `to` and all messages after it.
const complete = ({ fake, setHeld, setRevert }: Resumed, to: string, held: Messages): void => {
  setRevert(undefined);
  setHeld(held);
  fake.completeRevert({ sessionID: 'ses_1', to });
};

describe('the todo list in the older messages after a completed revert', () => {
  const NEW_TURN = [user('msg_new')];

  test('does not show a list from the reverted messages of each page', async () => {
    const all = history(700, { 150: 3, 350: 4, 550: 2 });
    const resumed = await openResumed(all.slice(-HELD));
    const { screen, requests, setRevert, numbers } = resumed;
    await screen.frame();
    requests.answer(0, all);
    await screen.frame();
    setRevert('msg_540');
    await screen.frame();
    requests.answer(1, all);
    expect(await numbers()).toBe('0/4');
    setRevert('msg_340');
    await screen.frame();
    requests.answer(2, all);
    expect(await numbers()).toBe('0/3');
    complete(resumed, 'msg_340', NEW_TURN);
    expect(await numbers()).toBe('0/3');
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });

  test('uses the next page when the new prompt comes during its request and the page has only older messages', async () => {
    const all = history(700, { 350: 4 });
    const resumed = await openResumed(all.slice(-HELD));
    const { screen, requests, setRevert, numbers } = resumed;
    await screen.frame();
    requests.answer(0, all);
    await screen.frame();
    setRevert('msg_600');
    await screen.frame();
    complete(resumed, 'msg_600', NEW_TURN);
    await screen.frame();
    requests.answer(1, all);
    expect(await numbers()).toBe('0/4');
    expect(requests.inputs).toHaveLength(3);
    screen.destroy();
  });

  // The server removed the message of the cursor, and gives an empty page for such a cursor.
  test.each([
    ['from before the new prompt', false],
    ['from after the new prompt', true],
  ])(
    'starts the search again when the revert removes all loaded messages, and ignores a page %s',
    async (_case, late) => {
      const all = history(700, { 50: 3, 450: 4 });
      const left = [...all.slice(0, 400), ...NEW_TURN];
      const resumed = await openResumed(all.slice(-HELD));
      const { screen, requests, setRevert, numbers } = resumed;
      await screen.frame();
      requests.answer(0, all);
      await screen.frame();
      setRevert('msg_400');
      await screen.frame();
      complete(resumed, 'msg_400', NEW_TURN);
      expect(await screen.frame()).toEqual(NO_LIST);
      expect(requests.inputs[2]).toEqual(FIRST_PAGE);
      requests.answer(1, late ? left : all);
      expect(await screen.frame()).toEqual(NO_LIST);
      requests.answer(2, left);
      await screen.frame();
      requests.answer(3, left);
      expect(await numbers()).toBe('0/3');
      expect(requests.inputs).toHaveLength(5);
      screen.destroy();
    },
  );

  test('starts the search again when the first page has only reverted messages', async () => {
    const all = history(700, { 0: 3, 550: 4 });
    const left = [...all.slice(0, 200), ...NEW_TURN];
    const resumed = await openResumed(all.slice(-HELD));
    const { screen, requests, setRevert, numbers } = resumed;
    setRevert('msg_200');
    await screen.frame();
    complete(resumed, 'msg_200', NEW_TURN);
    await screen.frame();
    requests.answer(0, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    expect(requests.inputs[1]).toEqual(FIRST_PAGE);
    requests.answer(1, left);
    await screen.frame();
    requests.answer(2, left);
    expect(await numbers()).toBe('0/3');
    screen.destroy();
  });

  test('removes the reverted messages also after a failed later request, and sends no request', async () => {
    const all = history(700, { 520: 3, 600: 4 });
    const resumed = await openResumed(all.slice(-HELD));
    const { screen, requests, setRevert, numbers } = resumed;
    await screen.frame();
    requests.answer(0, all);
    await screen.frame();
    setRevert('msg_510');
    await screen.frame();
    requests.fail(1);
    expect(await screen.frame()).toEqual(NO_LIST);
    setRevert('msg_560');
    expect(await numbers()).toBe('0/3');
    complete(resumed, 'msg_560', NEW_TURN);
    expect(await numbers()).toBe('0/3');
    setRevert('msg_510');
    complete(resumed, 'msg_510', NEW_TURN);
    expect(await screen.frame()).toEqual(NO_LIST);
    expect(requests.inputs).toHaveLength(2);
    screen.destroy();
  });
});
