import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import { fakeHost, findClaim } from './fake-host.ts';

const APP = '/home/al/app';
const SITE = '/srv/site';
const RULE = '═'.repeat(30);

// The output of `git status` on a branch with no upstream.
const onBranch = (branch: string): string =>
  `# branch.oid 2f46194eab3934256924212b9c26fc19d79a5fbe\n# branch.head ${branch}\n`;

// The output of a git process that hangs.
const NEVER = Promise.withResolvers<string>().promise;

type Screen = {
  // Lets each result that is ready arrive, draws the Sidebar, and gives its rows.
  readonly frame: () => Promise<Array<string>>;
  readonly destroy: () => void;
};

// Starts the Plugin and draws its claim on `sidebar.content` for the session.
async function open(
  { host, claims }: Pick<ReturnType<typeof fakeHost>, 'host' | 'claims'>,
  git: Parameters<typeof start>[2],
  sessionID: () => string = () => 'ses_1',
): Promise<Screen> {
  start(host, Pass, git);
  const content = findClaim(claims, 'sidebar.content');
  const input = {
    get sessionID(): string {
      return sessionID();
    },
  };
  const t = await testRender((): JSX.Element => content.render(input), { width: 30, height: 10 });
  return {
    frame: async () => {
      await new Promise((resolve) => {
        setImmediate(resolve);
      });
      await t.renderOnce();
      await t.renderOnce();
      const rows = t.captureCharFrame().trimEnd().split('\n');
      return rows.map((row) => row.trimEnd());
    },
    destroy: () => t.renderer.destroy(),
  };
}

describe('the Header of the Plugin entry', () => {
  beforeEach(() => {
    vi.stubEnv('HOME', '/home/al');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  test.each(['replace', 'append'])(
    'shows the path and the git state with sidebarMode %o',
    async (sidebarMode) => {
      const fake = fakeHost({ options: { sidebarMode }, sessions: () => ({ ses_1: APP }) });
      const { git } = fakeGit({ [APP]: { status: onBranch('main'), numstat: '3\t1\ta\n' } });
      const screen = await open(fake, git);
      expect(await screen.frame()).toEqual([
        '~/app',
        '',
        '\uE725 main',
        '\uE728 +3 -1 lines changed',
        '',
        RULE,
      ]);
      screen.destroy();
    },
  );

  test('runs the 2 git commands in the session folder', async () => {
    const { git, calls } = fakeGit();
    const screen = await open(fakeHost({ sessions: () => ({ ses_1: APP }) }), git);
    await screen.frame();
    expect(calls).toEqual([
      {
        args: ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '--show-stash'],
        cwd: APP,
      },
      { args: ['--no-optional-locks', 'diff', '--numstat', 'HEAD'], cwd: APP },
    ]);
    screen.destroy();
  });

  test('runs no git process with sidebar: false', () => {
    const { host } = fakeHost({ options: { sidebar: false } });
    const { git, calls } = fakeGit();
    start(host, Pass, git);
    expect(calls).toEqual([]);
  });

  test.each([
    ['the home folder as ~', '/home/al', '~'],
    ['a different folder that starts with the same text', '/home/alex', '/home/alex'],
  ])('shows %s', async (_case, directory, row) => {
    const fake = fakeHost({ sessions: () => ({ ses_1: directory }) });
    const screen = await open(fake, fakeGit().git);
    expect(await screen.frame()).toEqual([row, '', RULE]);
    screen.destroy();
  });

  test.each([
    ['the worktree icon in a worktree', '/srv/wt', '/srv/wt', '\u{F0645} main'],
    ['the branch icon in a subfolder of the main checkout', `${SITE}/sub`, SITE, '\uE725 main'],
  ])('shows %s', async (_case, directory, root, row) => {
    const fake = fakeHost({
      sessions: () => ({ ses_1: directory }),
      locate: () => Promise.resolve({ directory: root, canonical: SITE }),
    });
    const { git } = fakeGit({ [directory]: { status: onBranch('main') } });
    const screen = await open(fake, git);
    expect((await screen.frame())[2]).toBe(row);
    screen.destroy();
  });

  test('shows the git state with the branch icon when opencode does not give the location', async () => {
    const fake = fakeHost({
      sessions: () => ({ ses_1: SITE }),
      locate: () => Promise.reject(new Error('503')),
    });
    const { git } = fakeGit({ [SITE]: { status: onBranch('main') } });
    const screen = await open(fake, git);
    expect((await screen.frame())[2]).toBe('\uE725 main');
    screen.destroy();
  });

  test('shows only the rule for a session that opencode does not have', async () => {
    const { git, calls } = fakeGit();
    const screen = await open(fakeHost({ sessions: () => ({}) }), git);
    expect(await screen.frame()).toEqual(['', RULE]);
    expect(calls).toEqual([]);
    screen.destroy();
  });

  test('shows the new path at once after a change of the session tab, and then the new git state', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const site = Promise.withResolvers<string>();
    const fake = fakeHost({ sessions: () => ({ ses_1: APP, ses_2: SITE }) });
    const { git } = fakeGit({
      [APP]: { status: onBranch('main') },
      [SITE]: { status: site.promise },
    });
    const screen = await open(fake, git, sessionID);
    expect((await screen.frame())[2]).toBe('\uE725 main');
    setSessionID('ses_2');
    expect(await screen.frame()).toEqual([SITE, '', RULE]);
    site.resolve(onBranch('next'));
    expect(await screen.frame()).toEqual([SITE, '', '\uE725 next', '', RULE]);
    screen.destroy();
  });

  test('refreshes after a change to a session tab with the same folder', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const { git, calls } = fakeGit();
    const fake = fakeHost({ sessions: () => ({ ses_1: APP, ses_2: APP }) });
    const screen = await open(fake, git, sessionID);
    await screen.frame();
    calls.length = 0;
    setSessionID('ses_2');
    await screen.frame();
    expect(calls.map(({ cwd }) => cwd)).toEqual([APP, APP]);
    screen.destroy();
  });

  test('does not show a late result for the previous folder, and stops its git process', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const app = Promise.withResolvers<string>();
    const fake = fakeHost({ sessions: () => ({ ses_1: APP, ses_2: SITE }) });
    const { git, stopped } = fakeGit({ [APP]: { status: app.promise } });
    const screen = await open(fake, git, sessionID);
    await screen.frame();
    setSessionID('ses_2');
    app.resolve(onBranch('main'));
    expect(await screen.frame()).toEqual([SITE, '', RULE]);
    expect(stopped).toEqual([APP]);
    screen.destroy();
  });

  test.each([
    ['git status', { status: NEVER }],
    ['git diff', { status: onBranch('main'), numstat: NEVER }],
  ])('stops %s after 5 seconds and shows only the path and the rule', async (_case, repo) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { git, stopped } = fakeGit({ [APP]: repo });
    const screen = await open(fakeHost({ sessions: () => ({ ses_1: APP }) }), git);
    await screen.frame();
    vi.advanceTimersByTime(4999);
    expect(stopped).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(stopped).toEqual([APP]);
    expect(await screen.frame()).toEqual(['~/app', '', RULE]);
    screen.destroy();
  });

  test('stops the git process when the Header leaves the screen', async () => {
    const { git, stopped } = fakeGit({ [APP]: { status: NEVER } });
    const screen = await open(fakeHost({ sessions: () => ({ ses_1: APP }) }), git);
    await screen.frame();
    screen.destroy();
    expect(stopped).toEqual([APP]);
  });
});
