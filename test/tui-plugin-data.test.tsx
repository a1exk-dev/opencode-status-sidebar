import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import type { RawOptions } from '../src/settings/options.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { heldBackRequests } from './held-back.ts';
import { callReply, skillCall, subagentCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';

const APP = '/srv/app';
const ALL = ['context', 'speed', 'todo', 'skills', 'mcp', 'agents'];

// Gives the saved settings that show only the Sidebar plugins `ids`.
const showing = (ids: ReadonlyArray<string>): RawOptions =>
  Object.fromEntries(
    ALL.map((id) => [`plugins.${id}.enabled`, ids.includes(id) ? undefined : false]),
  );

type Messages = ReadonlyArray<SessionMessage>;

const history = (count: number): Messages =>
  Array.from({ length: count }, (_, index) => user(`msg_${index}`));

const start = (sessionID: string): SessionMessage =>
  callReply(`msg_start_${sessionID}`, subagentCall(sessionID));

type Opened = {
  readonly screen: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  // The name of each request that the host got after the last call.
  readonly sent: () => Promise<ReadonlyArray<string>>;
  // Turns the Sidebar plugins `ids` on and the other ones off.
  readonly show: (ids: ReadonlyArray<string>) => Promise<void>;
};

// Draws the Sidebar with the Sidebar plugins `ids`.
async function open(
  ids: ReadonlyArray<string>,
  input: Parameters<typeof fakeHost>[0] = {},
  sessionID = (): string => 'ses_1',
): Promise<Opened> {
  let names: Array<string> = [];
  const answer =
    <Value,>(name: string, value: Value) =>
    (): Promise<Value> => {
      names.push(name);
      return Promise.resolve(value);
    };
  const fake = fakeHost({
    settings: showing(ids),
    sessions: () => ({ ses_1: APP, ses_2: '/srv/site' }),
    loadMessages: answer('messages', { data: [], cursor: {} }),
    syncModels: answer('models', undefined),
    syncSkills: answer('skills', undefined),
    syncMcpServers: answer('servers', undefined),
    readConfig: answer('config', []),
    askTodoTool: answer('todowrite', { on: true }),
    askFolders: answer('folders', { home: '/h', config: '/c', cache: '/k' }),
    askToolCounts: answer('toolCounts', { counts: {} }),
    ...input,
  });
  const screen = await openSidebar(fake, fakeGit().git, { width: 37, sessionID });
  return {
    screen,
    fake,
    show: async (shown) => {
      await fake.saveSettings(showing(shown));
    },
    sent: async () => {
      await screen.frame();
      const result = names.toSorted();
      names = [];
      return result;
    },
  };
}

describe('the requests of the Sidebar plugins', () => {
  test.each([
    ['no Sidebar plugin', [], []],
    ['Context', ['context'], ['models']],
    ['Speed', ['speed'], ['messages']],
    ['Todo', ['todo'], ['messages', 'todowrite']],
    ['Skills', ['skills'], ['folders', 'messages', 'skills']],
    ['MCP', ['mcp'], ['config', 'folders', 'messages', 'servers', 'toolCounts']],
    ['Agents & shells', ['agents'], ['messages']],
    [
      'all Sidebar plugins',
      ALL,
      ['config', 'folders', 'messages', 'models', 'servers', 'skills', 'todowrite', 'toolCounts'],
    ],
  ])('are only those that %s needs, each 1 time', async (_case, ids, expected) => {
    const { screen, sent } = await open(ids);
    expect(await sent()).toEqual(expected);
    screen.destroy();
  });

  test('stop when the Sidebar plugin goes away, and those of the other Sidebar plugins continue', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const { screen, fake, sent, show } = await open(['todo', 'skills', 'mcp'], {}, sessionID);
    await sent();
    await show(['skills']);
    expect(await sent()).toEqual([]);
    fake.emit('config.updated', APP);
    expect(await sent()).toEqual(['folders']);
    setSessionID('ses_2');
    expect(await sent()).toEqual(['folders', 'messages', 'skills']);
    await show([]);
    fake.emit('config.updated', APP);
    setSessionID('ses_1');
    expect(await sent()).toEqual([]);
    screen.destroy();
  });

  test('start when the Sidebar plugin comes later, with no second request for the data of a different one', async () => {
    const { screen, sent, show } = await open(['skills']);
    await sent();
    await show(['skills', 'mcp']);
    expect(await sent()).toEqual(['config', 'servers', 'toolCounts']);
    screen.destroy();
  });
});

describe('the older messages', () => {
  test('load while 1 Sidebar plugin needs the full history, and stop after it goes away', async () => {
    const requests = heldBackRequests();
    const all = history(900);
    const { screen, show } = await open(['speed', 'skills', 'mcp'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: all.slice(-20) }),
    });
    const answer = async (index: number): Promise<number> => {
      requests.answer(index, all);
      await screen.frame();
      return requests.inputs.length;
    };
    await screen.frame();
    expect(await answer(0)).toBe(2);
    await show(['speed', 'skills']);
    expect(await answer(1)).toBe(3);
    await show(['speed']);
    expect(await answer(2)).toBe(3);
    await show(['speed', 'mcp']);
    await screen.frame();
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });

  test('of a gap stop when no Sidebar plugin needs them, and load after one needs them again', async () => {
    const requests = heldBackRequests();
    const all = [callReply('msg_first', skillCall('docs')), ...history(700)];
    const [held, setHeld] = createSignal(all.slice(0, 50));
    const { screen, show } = await open(['skills'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: held() }),
    });
    await screen.frame();
    requests.answer(0, held());
    await screen.frame();
    // The new messages arrive while no Sidebar plugin needs them.
    await show([]);
    await screen.frame();
    setHeld(all.slice(-20));
    await show(['skills']);
    await screen.frame();
    expect(requests.inputs).toHaveLength(2);
    await show([]);
    await screen.frame();
    requests.answer(1, all);
    await screen.frame();
    expect(requests.inputs).toHaveLength(2);
    await show(['skills']);
    for (const index of [2, 3, 4, 5]) {
      await screen.frame();
      requests.answer(index, all);
    }
    expect((await screen.frame()).join('\n')).toContain('docs');
    expect(requests.inputs).toHaveLength(6);
    screen.destroy();
  });
});

const running = (): Readonly<Record<string, 'running'>> => ({ ses_1: 'running', ses_a: 'running' });

describe('the messages of a subagent', () => {
  test('load 1 time when a Sidebar plugin goes away during the request and a different one needs them', async () => {
    const requests = heldBackRequests();
    const main = [start('ses_a')];
    const { screen, show } = await open(['skills', 'mcp'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: main }),
      statuses: running,
    });
    await screen.frame();
    requests.answer(0, main);
    await screen.frame();
    await show(['skills']);
    await screen.frame();
    requests.answer(1, [callReply('msg_a', skillCall('docs'))]);
    expect((await screen.frame()).join('\n')).toContain('docs');
    expect(requests.inputs.map(({ sessionID }) => sessionID)).toEqual(['ses_1', 'ses_a']);
    screen.destroy();
  });

  test('load again after a new call when the Sidebar plugin that came last went away', async () => {
    const requests = heldBackRequests();
    const [main, setMain] = createSignal<Messages>([start('ses_a')]);
    const { screen, show } = await open(['skills', 'mcp'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: main() }),
    });
    await screen.frame();
    requests.answer(0, main());
    await screen.frame();
    requests.answer(1, [user('msg_a')]);
    await screen.frame();
    await show(['skills']);
    await screen.frame();
    setMain([...main(), callReply('msg_again', subagentCall('ses_a', 'explore', 'completed', 9))]);
    await screen.frame();
    requests.answer(2, [user('msg_a'), callReply('msg_b', skillCall('docs'))]);
    expect((await screen.frame()).join('\n')).toContain('docs');
    screen.destroy();
  });
});

test('Agents & shells asks for no more sessions of its subagents after it goes away', async () => {
  const asked: Array<{ readonly id: string } & PromiseWithResolvers<void>> = [];
  const { screen, show } = await open(['agents'], {
    messages: () => ({ ses_1: [start('ses_a'), start('ses_b')] }),
    syncSession: (id) => {
      const request = { id, ...Promise.withResolvers<void>() };
      asked.push(request);
      return request.promise;
    },
  });
  const ids = async (): Promise<ReadonlyArray<string>> => {
    await screen.frame();
    return asked.map(({ id }) => id);
  };
  expect(await ids()).toEqual(['ses_a']);
  await show([]);
  await screen.frame();
  asked[0]?.resolve();
  expect(await ids()).toEqual(['ses_a']);
  await show(['agents']);
  expect(await ids()).toEqual(['ses_a', 'ses_b']);
  screen.destroy();
});
