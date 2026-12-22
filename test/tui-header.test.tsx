import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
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

// The folder of each `git status` process. Each refresh runs 1 such process.
const gitStatusRuns = (calls: ReturnType<typeof fakeGit>['calls']): Array<string> =>
  calls.filter(({ args }) => args.includes('status')).map(({ cwd }) => cwd);

// The output of a git process that hangs.
const NEVER = Promise.withResolvers<string>().promise;

// The timers that a test moves. `setImmediate` stays real, so that `frame` can let the results arrive.
const TIMERS: Array<'setTimeout' | 'clearTimeout' | 'setInterval' | 'clearInterval'> = [
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
];

type Screen = {
  // Lets each result that is ready arrive, draws the Sidebar, and gives its rows.
  readonly frame: () => Promise<Array<string>>;
  // The number of redraws that the Plugin asked for.
  readonly redraws: () => number;
  // Hides the Sidebar or shows it again, as opencode does on a narrow screen.
  readonly show: (shown: boolean) => void;
  // Stops the Plugin.
  readonly release: () => void;
  readonly destroy: () => void;
};

// Starts the Plugin and draws its claim on `sidebar.content` for the session.
async function open(
  { host, claims, draws }: ReturnType<typeof fakeHost>,
  git: Parameters<typeof start>[2],
  sessionID: () => string = () => 'ses_1',
): Promise<Screen> {
  const release = start(host, Pass, git);
  const [shown, setShown] = createSignal(true);
  const content = findClaim(claims, 'sidebar.content');
  const input = {
    get sessionID(): string {
      return sessionID();
    },
  };
  const t = await testRender(
    (): JSX.Element => <Show when={shown() && draws(content)}>{content.render(input)}</Show>,
    { width: 30, height: 10 },
  );
  const redraw = vi.spyOn(t.renderer, 'requestRender');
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
    redraws: () => redraw.mock.calls.length,
    show: (value) => {
      setShown(value);
    },
    release,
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
    vi.useFakeTimers({ toFake: TIMERS });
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

  test('refreshes every 5 seconds', async () => {
    vi.useFakeTimers({ toFake: TIMERS });
    const repo = { status: onBranch('main') };
    const { git } = fakeGit({ [APP]: repo });
    const screen = await open(fakeHost({ sessions: () => ({ ses_1: APP }) }), git);
    await screen.frame();
    for (const branch of ['next', 'last']) {
      repo.status = onBranch(branch);
      vi.advanceTimersByTime(4999);
      expect((await screen.frame())[2]).not.toBe(`\uE725 ${branch}`);
      vi.advanceTimersByTime(1);
      expect((await screen.frame())[2]).toBe(`\uE725 ${branch}`);
    }
    screen.destroy();
  });

  // An event of the session folder, and an event of a different folder.
  test.each(
    (
      [
        'vcs.branch.updated',
        'filesystem.changed',
        'session.tool.success',
        'session.tool.failed',
        'session.shell.ended',
        'session.moved',
        'session.execution.succeeded',
        'session.execution.failed',
        'session.execution.interrupted',
      ] as const
    ).flatMap((type) => [[type, APP] as const, [type, SITE] as const]),
  )('refreshes after the event %s from %s', async (type, directory) => {
    const repo = { status: onBranch('main') };
    const fake = fakeHost({ sessions: () => ({ ses_1: APP }) });
    const screen = await open(fake, fakeGit({ [APP]: repo }).git);
    await screen.frame();
    repo.status = onBranch('next');
    fake.emit(type, directory);
    expect((await screen.frame())[2]).toBe('\uE725 next');
    screen.destroy();
  });

  test('runs 1 more refresh after 2 or more requests during a refresh', async () => {
    const first = Promise.withResolvers<string>();
    const repo: { status: string | Promise<string> } = { status: first.promise };
    const { git, calls } = fakeGit({ [APP]: repo });
    const fake = fakeHost({ sessions: () => ({ ses_1: APP }) });
    const screen = await open(fake, git);
    await screen.frame();
    repo.status = onBranch('next');
    fake.emit('session.tool.success', APP);
    fake.emit('filesystem.changed', APP);
    await screen.frame();
    expect(gitStatusRuns(calls)).toEqual([APP]);
    first.resolve(onBranch('main'));
    expect((await screen.frame())[2]).toBe('\uE725 next');
    expect(gitStatusRuns(calls)).toEqual([APP, APP]);
    screen.destroy();
  });

  test('does not draw again after a result that is equal to the last result', async () => {
    const repo = {
      status: `${onBranch('(detached)')}# branch.ab +1 -0\n? new.txt\n`,
      numstat: '3\t1\ta\n',
    };
    const fake = fakeHost({ sessions: () => ({ ses_1: APP }) });
    const { git, calls } = fakeGit({ [APP]: repo });
    const screen = await open(fake, git);
    await screen.frame();
    const before = screen.redraws();
    fake.emit('session.tool.success', APP);
    await screen.frame();
    expect(gitStatusRuns(calls)).toEqual([APP, APP]);
    expect(screen.redraws()).toBe(before);
    repo.status = onBranch('next');
    fake.emit('session.tool.success', APP);
    await screen.frame();
    expect(screen.redraws()).toBeGreaterThan(before);
    screen.destroy();
  });

  test('shows the git state of the new folder after a change of the session tab during a refresh', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const fake = fakeHost({ sessions: () => ({ ses_1: APP, ses_2: SITE }) });
    const { git } = fakeGit({
      [APP]: { status: NEVER },
      [SITE]: { status: onBranch('next') },
    });
    const screen = await open(fake, git, sessionID);
    await screen.frame();
    setSessionID('ses_2');
    expect(await screen.frame()).toEqual([SITE, '', '\uE725 next', '', RULE]);
    screen.destroy();
  });

  test('shows only the path and the rule after git fails, and the git state after the next refresh', async () => {
    const repo: { status: string | undefined } = { status: onBranch('main') };
    const fake = fakeHost({ sessions: () => ({ ses_1: APP }) });
    const screen = await open(fake, fakeGit({ [APP]: repo }).git);
    expect((await screen.frame())[2]).toBe('\uE725 main');
    repo.status = undefined;
    fake.emit('filesystem.changed', APP);
    expect(await screen.frame()).toEqual(['~/app', '', RULE]);
    repo.status = onBranch('next');
    fake.emit('filesystem.changed', APP);
    expect((await screen.frame())[2]).toBe('\uE725 next');
    screen.destroy();
  });

  test('refreshes again after a git process runs for more than 5 seconds', async () => {
    vi.useFakeTimers({ toFake: TIMERS });
    const repo: { status: string | Promise<string> } = { status: onBranch('main') };
    const fake = fakeHost({ sessions: () => ({ ses_1: APP }) });
    const screen = await open(fake, fakeGit({ [APP]: repo }).git);
    await screen.frame();
    vi.advanceTimersByTime(1000);
    repo.status = NEVER;
    fake.emit('filesystem.changed', APP);
    await screen.frame();
    // The timer asks for a refresh while the git process hangs.
    vi.advanceTimersByTime(4999);
    repo.status = onBranch('next');
    expect((await screen.frame())[2]).toBe('\uE725 main');
    vi.advanceTimersByTime(1);
    expect((await screen.frame())[2]).toBe('\uE725 next');
    screen.destroy();
  });

  test.each<[string, (screen: Screen) => void]>([
    ['the Header leaves the screen', (screen) => screen.show(false)],
    ['the host releases the Plugin', (screen) => screen.release()],
  ])('runs no git process after %s', async (_case, stop) => {
    vi.useFakeTimers({ toFake: TIMERS });
    const { git, calls } = fakeGit();
    const fake = fakeHost({ sessions: () => ({ ses_1: APP }) });
    const screen = await open(fake, git);
    await screen.frame();
    // A request that waits for the end of a refresh also starts no refresh.
    fake.emit('filesystem.changed', APP);
    fake.emit('filesystem.changed', APP);
    stop(screen);
    calls.length = 0;
    vi.advanceTimersByTime(10_000);
    fake.emit('session.tool.success', APP);
    await screen.frame();
    expect(calls).toEqual([]);
    screen.destroy();
  });

  test('refreshes at once when the Header draws again', async () => {
    vi.useFakeTimers({ toFake: TIMERS });
    const repo = { status: onBranch('main') };
    const { git } = fakeGit({ [APP]: repo });
    const screen = await open(fakeHost({ sessions: () => ({ ses_1: APP }) }), git);
    await screen.frame();
    screen.show(false);
    await screen.frame();
    repo.status = onBranch('next');
    screen.show(true);
    expect((await screen.frame())[2]).toBe('\uE725 next');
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
