import { createSignal } from 'solid-js';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import type { BuiltinPlugin } from '../src/plugins/registry.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { heldBackRequests } from './held-back.ts';
import { callReply, skillCall, subagentCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';

// The registry gives a constant list. The tests replace the list with one that changes, as a change of the settings does.
const registry = vi.hoisted(() => ({
  read: undefined as
    | ((all: ReadonlyArray<BuiltinPlugin>) => ReadonlyArray<BuiltinPlugin>)
    | undefined,
}));
vi.mock('../src/plugins/registry.ts', async (importOriginal) => {
  const { builtinPlugins } = await importOriginal<{
    readonly builtinPlugins: ReadonlyArray<BuiltinPlugin>;
  }>();
  return {
    get builtinPlugins(): ReadonlyArray<BuiltinPlugin> {
      return registry.read?.(builtinPlugins) ?? builtinPlugins;
    },
  };
});

const APP = '/srv/app';
const ALL = ['context', 'speed', 'todo', 'skills', 'mcp', 'agents'];

const [shownIDs, setShownIDs] = createSignal<ReadonlyArray<string>>(ALL);

beforeEach(() => {
  setShownIDs(ALL);
  registry.read = (all) => shownIDs().flatMap((id) => all.filter((plugin) => plugin.id === id));
});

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
};

// Draws the Sidebar with the Sidebar plugins `ids`.
async function open(
  ids: ReadonlyArray<string>,
  input: Parameters<typeof fakeHost>[0] = {},
  sessionID = (): string => 'ses_1',
): Promise<Opened> {
  setShownIDs(ids);
  let names: Array<string> = [];
  const answer =
    <Value,>(name: string, value: Value) =>
    (): Promise<Value> => {
      names.push(name);
      return Promise.resolve(value);
    };
  const fake = fakeHost({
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
    const { screen, fake, sent } = await open(['todo', 'skills', 'mcp'], {}, sessionID);
    await sent();
    setShownIDs(['skills']);
    expect(await sent()).toEqual([]);
    fake.emit('config.updated', APP);
    expect(await sent()).toEqual(['folders']);
    setSessionID('ses_2');
    expect(await sent()).toEqual(['folders', 'messages', 'skills']);
    setShownIDs([]);
    fake.emit('config.updated', APP);
    setSessionID('ses_1');
    expect(await sent()).toEqual([]);
    screen.destroy();
  });

  test('start when the Sidebar plugin comes later, with no second request for the data of a different one', async () => {
    const { screen, sent } = await open(['skills']);
    await sent();
    setShownIDs(['skills', 'mcp']);
    expect(await sent()).toEqual(['config', 'servers', 'toolCounts']);
    screen.destroy();
  });
});

describe('the older messages', () => {
  test('load while 1 Sidebar plugin needs the full history, and stop after it goes away', async () => {
    const requests = heldBackRequests();
    const all = history(900);
    const { screen } = await open(['speed', 'skills', 'mcp'], {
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
    setShownIDs(['speed', 'skills']);
    expect(await answer(1)).toBe(3);
    setShownIDs(['speed']);
    expect(await answer(2)).toBe(3);
    setShownIDs(['speed', 'mcp']);
    await screen.frame();
    expect(requests.inputs).toHaveLength(4);
    screen.destroy();
  });

  test('of a gap stop when no Sidebar plugin needs them, and load after one needs them again', async () => {
    const requests = heldBackRequests();
    const all = [callReply('msg_first', skillCall('docs')), ...history(700)];
    const [held, setHeld] = createSignal(all.slice(0, 50));
    const { screen } = await open(['skills'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: held() }),
    });
    await screen.frame();
    requests.answer(0, held());
    await screen.frame();
    // The new messages arrive while no Sidebar plugin needs them.
    setShownIDs([]);
    await screen.frame();
    setHeld(all.slice(-20));
    setShownIDs(['skills']);
    await screen.frame();
    expect(requests.inputs).toHaveLength(2);
    setShownIDs([]);
    await screen.frame();
    requests.answer(1, all);
    await screen.frame();
    expect(requests.inputs).toHaveLength(2);
    setShownIDs(['skills']);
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
    const { screen } = await open(['skills', 'mcp'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: main }),
      statuses: running,
    });
    await screen.frame();
    requests.answer(0, main);
    await screen.frame();
    setShownIDs(['skills']);
    await screen.frame();
    requests.answer(1, [callReply('msg_a', skillCall('docs'))]);
    expect((await screen.frame()).join('\n')).toContain('docs');
    expect(requests.inputs.map(({ sessionID }) => sessionID)).toEqual(['ses_1', 'ses_a']);
    screen.destroy();
  });

  test('load again after a new call when the Sidebar plugin that came last went away', async () => {
    const requests = heldBackRequests();
    const [main, setMain] = createSignal<Messages>([start('ses_a')]);
    const { screen } = await open(['skills', 'mcp'], {
      loadMessages: requests.loadMessages,
      messages: () => ({ ses_1: main() }),
    });
    await screen.frame();
    requests.answer(0, main());
    await screen.frame();
    requests.answer(1, [user('msg_a')]);
    await screen.frame();
    setShownIDs(['skills']);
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
  const { screen } = await open(['agents'], {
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
  setShownIDs([]);
  await screen.frame();
  asked[0]?.resolve();
  expect(await ids()).toEqual(['ses_a']);
  setShownIDs(['agents']);
  expect(await ids()).toEqual(['ses_a', 'ses_b']);
  screen.destroy();
});

test('a new sequence keeps the open list of each Sidebar plugin', async () => {
  const { screen } = await open(['skills', 'todo'], {
    skills: () => ({ [APP]: [{ id: 'plan', name: 'plan', path: `${APP}/plan/SKILL.md` }] }),
  });
  const rows = await screen.frame();
  await screen.click(
    8,
    rows.findIndex((row) => row.includes('1 more available')),
  );
  const own = async (): Promise<ReadonlyArray<string>> => {
    const all = await screen.frame();
    const top = all.findIndex((row) => row.startsWith('▼ Skills:'));
    return all.slice(top, top + 6);
  };
  const before = await own();
  expect(before.at(-1)).toContain('plan');
  setShownIDs(['todo', 'skills']);
  expect(await own()).toEqual(before);
  const titles = (await screen.frame()).filter((row) => /^(▼|─)/u.test(row));
  expect(titles.map((row) => row.slice(0, 7))).toEqual(['▼ Todo:', '───────', '▼ Skill']);
  screen.destroy();
});
