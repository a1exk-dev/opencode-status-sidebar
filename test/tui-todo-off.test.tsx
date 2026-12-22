import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import type { TodowriteAnswer } from '../src/rpc.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { heldBackRequests } from './held-back-requests.ts';
import { callReply, todoCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

const TOOL_OFF = ['▼ Todo:', '', '  todowrite is off'];
const NO_LIST = ['▼ Todo:', '', '  no tasks yet'];

const todoList = (count: number): SessionMessage =>
  callReply(
    `msg_list_${count}`,
    todoCall(Array.from({ length: count }, () => ({ content: 'Read', status: 'pending' }))),
  );

type FakeHost = ReturnType<typeof fakeHost>;

// Draws the Sidebar and gives the rows of `Todo`.
const open = async (fake: FakeHost, sessionID?: () => string): Promise<Screen> =>
  onlyPlugin(
    await openSidebar(fake, fakeGit().git, { width: 37, ...(sessionID && { sessionID }) }),
    'Todo',
  );

const answer = (on: boolean) => (): Promise<TodowriteAnswer> => Promise.resolve({ on });

// The calls of the RPC. A test gives each answer when it wants.
function heldBackCalls(): {
  readonly askTodoTool: (directory: string) => Promise<TodowriteAnswer>;
  readonly directories: Array<string>;
  readonly answer: (index: number, on: boolean) => void;
  readonly fail: (index: number) => void;
} {
  const directories: Array<string> = [];
  const calls: Array<PromiseWithResolvers<TodowriteAnswer>> = [];
  return {
    directories,
    askTodoTool: (directory) => {
      const call = Promise.withResolvers<TodowriteAnswer>();
      directories.push(directory);
      calls.push(call);
      return call.promise;
    },
    answer: (index, on) => calls[index]?.resolve({ on }),
    fail: (index) => calls[index]?.reject(new Error('RPC is unavailable')),
  };
}

describe('Todo while the todowrite tool is off', () => {
  test('shows todowrite is off in the muted color, with an empty right side', async () => {
    const screen = await open(fakeHost({ askTodoTool: answer(false) }));
    expect(await screen.frame()).toEqual(TOOL_OFF);
    expect(screen.fg(2, 2)).toEqual(theme.text.muted);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Todo:']);
    screen.destroy();
  });

  test('shows no tasks yet until the search reaches the start of the session', async () => {
    const all = Array.from({ length: 250 }, (_, index) => user(`msg_${index}`));
    const requests = heldBackRequests();
    const screen = await open(
      fakeHost({
        askTodoTool: answer(false),
        messages: () => ({ ses_1: all.slice(-20) }),
        loadMessages: requests.loadMessages,
      }),
    );
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(0, all);
    expect(await screen.frame()).toEqual(NO_LIST);
    requests.answer(1, all);
    expect(await screen.frame()).toEqual(TOOL_OFF);
    screen.destroy();
  });

  test('shows no tasks yet after a failed request for messages', async () => {
    const requests = heldBackRequests();
    const screen = await open(
      fakeHost({ askTodoTool: answer(false), loadMessages: requests.loadMessages }),
    );
    await screen.frame();
    requests.fail(0);
    expect(await screen.frame()).toEqual(NO_LIST);
    screen.destroy();
  });

  test('keeps a list from before the tool was off', async () => {
    const screen = await open(
      fakeHost({ askTodoTool: answer(false), messages: () => ({ ses_1: [user(), todoList(3)] }) }),
    );
    expect((await screen.frame())[0]).toMatch(/ 0\/3$/);
    screen.destroy();
  });

  test('shows no tasks yet for a cleared list', async () => {
    const screen = await open(
      fakeHost({
        askTodoTool: answer(false),
        messages: () => ({ ses_1: [user(), todoList(3), todoList(0)] }),
      }),
    );
    expect(await screen.frame()).toEqual(NO_LIST);
    screen.destroy();
  });

  test('shows no tasks yet while a revert hides the list, and todowrite is off after the revert is complete', async () => {
    const all = [user('msg_0'), user('msg_1'), todoList(3)];
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>(all);
    const [revert, setRevert] = createSignal<string>();
    const fake = fakeHost({
      askTodoTool: answer(false),
      messages: () => ({ ses_1: messages() }),
      reverts: () => ({ ses_1: revert() }),
    });
    const screen = await open(fake);
    await screen.frame();
    setRevert('msg_1');
    fake.stageRevert({ sessionID: 'ses_1', revert: { messageID: 'msg_1' } });
    expect(await screen.frame()).toEqual(NO_LIST);
    // The user cancels the revert, and then starts it again.
    setRevert(undefined);
    expect((await screen.frame())[0]).toMatch(/ 0\/3$/);
    setRevert('msg_1');
    fake.stageRevert({ sessionID: 'ses_1', revert: { messageID: 'msg_1' } });
    expect(await screen.frame()).toEqual(NO_LIST);
    // A new prompt completes the revert, and opencode removes the messages.
    setRevert(undefined);
    setMessages([user('msg_0'), user('msg_new')]);
    fake.completeRevert({ sessionID: 'ses_1', to: 'msg_1' });
    expect(await screen.frame()).toEqual(TOOL_OFF);
    screen.destroy();
  });

  test('shows no tasks yet and no toast until the answer arrives', async () => {
    const calls = heldBackCalls();
    const fake = fakeHost({ askTodoTool: calls.askTodoTool });
    const screen = await open(fake);
    expect(await screen.frame()).toEqual(NO_LIST);
    calls.answer(0, false);
    expect(await screen.frame()).toEqual(TOOL_OFF);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  // This is the state of a user who has the Plugin only in `cli.json`.
  test('shows no tasks yet and no toast after a failed call', async () => {
    const calls = heldBackCalls();
    const fake = fakeHost({ askTodoTool: calls.askTodoTool });
    const screen = await open(fake);
    await screen.frame();
    calls.fail(0);
    expect(await screen.frame()).toEqual(NO_LIST);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('shows no tasks yet for an answer of a different form', async () => {
    const screen = await open(fakeHost({ askTodoTool: () => Promise.resolve({ on: 'no' }) }));
    expect(await screen.frame()).toEqual(NO_LIST);
    screen.destroy();
  });
});

describe('the state of the todowrite tool after a change', () => {
  test.each(['config.updated', 'plugin.updated'] as const)(
    'changes the text with the new answer after %s',
    async (type) => {
      const calls = heldBackCalls();
      const fake = fakeHost({ askTodoTool: calls.askTodoTool });
      const screen = await open(fake);
      await screen.frame();
      calls.answer(0, true);
      expect(await screen.frame()).toEqual(NO_LIST);
      fake.emit(type, '/srv/app');
      await screen.frame();
      calls.answer(1, false);
      expect(await screen.frame()).toEqual(TOOL_OFF);
      fake.emit(type, '/srv/app');
      // The text does not change until the new answer arrives.
      expect(await screen.frame()).toEqual(TOOL_OFF);
      calls.answer(2, true);
      expect(await screen.frame()).toEqual(NO_LIST);
      expect(calls.directories).toHaveLength(3);
      screen.destroy();
    },
  );

  test('ignores a late answer from before the change', async () => {
    const calls = heldBackCalls();
    const fake = fakeHost({ askTodoTool: calls.askTodoTool });
    const screen = await open(fake);
    await screen.frame();
    fake.emit('config.updated', '/srv/app');
    await screen.frame();
    calls.answer(1, true);
    await screen.frame();
    calls.answer(0, false);
    expect(await screen.frame()).toEqual(NO_LIST);
    screen.destroy();
  });

  test('does not show todowrite is off when the call after the change fails', async () => {
    const calls = heldBackCalls();
    const fake = fakeHost({ askTodoTool: calls.askTodoTool });
    const screen = await open(fake);
    await screen.frame();
    calls.answer(0, false);
    expect(await screen.frame()).toEqual(TOOL_OFF);
    fake.emit('plugin.updated', '/srv/app');
    await screen.frame();
    calls.fail(1);
    expect(await screen.frame()).toEqual(NO_LIST);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test('calls the RPC for the location of the session on the screen', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const calls = heldBackCalls();
    const fake = fakeHost({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site' }),
      askTodoTool: calls.askTodoTool,
    });
    const screen = await open(fake, sessionID);
    await screen.frame();
    calls.answer(0, false);
    expect(await screen.frame()).toEqual(TOOL_OFF);
    setSessionID('ses_2');
    expect(await screen.frame()).toEqual(NO_LIST);
    calls.answer(1, true);
    expect(await screen.frame()).toEqual(NO_LIST);
    // The Plugin knows the answer for the first location.
    setSessionID('ses_1');
    expect(await screen.frame()).toEqual(TOOL_OFF);
    expect(calls.directories).toEqual(['/srv/app', '/srv/site']);
    // The change can apply to the 2 locations. The Plugin asks for a location when it is on the screen.
    fake.emit('config.updated', '/srv/app');
    await screen.frame();
    expect(calls.directories).toEqual(['/srv/app', '/srv/site', '/srv/app']);
    setSessionID('ses_2');
    await screen.frame();
    expect(calls.directories).toEqual(['/srv/app', '/srv/site', '/srv/app', '/srv/site']);
    calls.answer(3, false);
    expect(await screen.frame()).toEqual(TOOL_OFF);
    screen.destroy();
  });
});
