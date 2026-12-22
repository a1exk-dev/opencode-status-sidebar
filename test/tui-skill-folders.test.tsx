import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { FoldersAnswer } from '../src/rpc.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { heldBack } from './held-back.ts';
import { callReply, skillCall } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

const APP = '/srv/app';
const SITE = '/srv/site';

// The folders of a server on a different machine.
const SERVER = { home: '/home/remote', config: '/opt/oc', cache: '/var/oc' };

// 1 skill in a folder of the TUI process, and 1 skill in each folder of the server. The last skill is the first row.
const SKILLS = [
  { id: 'local', name: 'local', path: '/home/al/.config/opencode/skills/local/SKILL.md' },
  { id: 'home', name: 'home', path: '/home/remote/.claude/skills/home/SKILL.md' },
  { id: 'cache', name: 'cache', path: '/var/oc/skills/1f2e/cache/SKILL.md' },
  { id: 'config', name: 'config', path: '/opt/oc/skills/config/SKILL.md' },
];

const OF_SERVER = { config: 'user', cache: 'url', home: 'user', local: 'config' };
const OF_TUI = { config: 'config', cache: 'config', home: 'config', local: 'user' };

type FakeHost = ReturnType<typeof fakeHost>;

const hostWith = (askFolders: (directory: string) => Promise<FoldersAnswer>): FakeHost => {
  const messages = SKILLS.map(({ id }, index) =>
    callReply(`msg_${index}`, skillCall(id, { created: index * 1000 })),
  );
  return fakeHost({
    sessions: () => ({ ses_1: APP, ses_2: SITE }),
    messages: () => ({ ses_1: messages, ses_2: messages }),
    skills: () => ({ [APP]: SKILLS, [SITE]: SKILLS }),
    askFolders,
  });
};

const open = async (fake: FakeHost, sessionID: () => string = () => 'ses_1'): Promise<Screen> =>
  onlyPlugin(await openSidebar(fake, fakeGit().git, { width: 37, sessionID }), 'Skills');

// The source text of each skill on the screen.
async function sources(screen: Screen): Promise<Readonly<Record<string, string>>> {
  const rows = (await screen.frame()).slice(2);
  return Object.fromEntries(
    rows.map((row) => {
      const [, name = '', source = ''] = row.trim().split(/\s+/);
      return [name, source];
    }),
  );
}

const heldBackFolders = (): ReturnType<typeof heldBack<string, FoldersAnswer>> =>
  heldBack<string, FoldersAnswer>('RPC is unavailable');

beforeEach(() => {
  vi.stubEnv('HOME', '/home/al');
  vi.stubEnv('OPENCODE_CONFIG_DIR', undefined);
  vi.stubEnv('XDG_CONFIG_HOME', undefined);
  vi.stubEnv('XDG_CACHE_HOME', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the sources of the skills with the folders of the server', () => {
  test('come from the TUI process until the answer arrives, and then from the server', async () => {
    const calls = heldBackFolders();
    const fake = hostWith(calls.send);
    const screen = await open(fake);
    expect(await sources(screen)).toEqual(OF_TUI);
    calls.answer(0, () => SERVER);
    expect(await sources(screen)).toEqual(OF_SERVER);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  // This is the state of a user who has the Plugin only in `cli.json`.
  test('come from the TUI process after a failed call, with no toast', async () => {
    const calls = heldBackFolders();
    const fake = hostWith(calls.send);
    const screen = await open(fake);
    await screen.frame();
    calls.fail(0);
    expect(await sources(screen)).toEqual(OF_TUI);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test.each<[string, FoldersAnswer]>([
    ['no object', null],
    ['a folder that is absent', { home: SERVER.home, config: SERVER.config }],
    ['a folder that is not a text', { ...SERVER, cache: 1 }],
    // Each path is below an empty folder.
    ['an empty folder', { ...SERVER, home: '' }],
  ])('come from the TUI process after an answer with %s', async (_case, answer) => {
    const fake = hostWith(() => Promise.resolve(answer));
    const screen = await open(fake);
    await screen.frame();
    expect(await sources(screen)).toEqual(OF_TUI);
    expect(fake.toasts).toEqual([]);
    screen.destroy();
  });

  test.each(['config.updated', 'plugin.updated'] as const)(
    'come from the new answer after %s',
    async (type) => {
      const calls = heldBackFolders();
      const fake = hostWith(calls.send);
      const screen = await open(fake);
      await screen.frame();
      // The server part starts after the first call.
      calls.fail(0);
      expect(await sources(screen)).toEqual(OF_TUI);
      fake.emit(type, APP);
      await screen.frame();
      calls.answer(1, () => SERVER);
      expect(await sources(screen)).toEqual(OF_SERVER);
      expect(calls.inputs).toEqual([APP, APP]);
      screen.destroy();
    },
  );

  test('come from the location of the session on the screen', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const calls = heldBackFolders();
    const screen = await open(hostWith(calls.send), sessionID);
    await screen.frame();
    calls.answer(0, () => SERVER);
    expect(await sources(screen)).toEqual(OF_SERVER);
    setSessionID('ses_2');
    expect(await sources(screen)).toEqual(OF_TUI);
    expect(calls.inputs).toEqual([APP, SITE]);
    screen.destroy();
  });
});
