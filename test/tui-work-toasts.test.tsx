import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ExecutionEvent, JobEvent, ShellCreatedEvent, ShellExitedEvent } from '../src/host.ts';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import type { FakeJob } from './fake-host.ts';
import { fakeHost } from './fake-host.ts';
import type { ToastOptions } from './fakes.ts';
import { NOW, shell, subagent } from './open-agents.tsx';
import { openSidebar } from './open-sidebar.tsx';

type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;
type ShellMetadata = ShellCreatedEvent['data']['info']['metadata'];
type SessionFields = {
  readonly parentID?: string;
  readonly title?: string;
  readonly agent?: string;
};

// The functions that send the events as opencode does. The time of an event is the time of the test.
function events({ work }: Pick<ReturnType<typeof fakeHost>, 'work'>): {
  readonly created: (sessionID: string, fields?: SessionFields) => void;
  readonly run: (
    type: 'started' | 'succeeded' | 'failed' | 'interrupted',
    sessionID: string,
  ) => void;
  readonly job: (info: FakeJob, status?: JobEvent['data']['info']['status']) => void;
  readonly shellCreated: (command: string, metadata: ShellMetadata) => void;
  readonly exited: (command: string, end: Omit<ShellExitedEvent['data'], 'id'>) => void;
} {
  return {
    created: (sessionID, fields = {}) => {
      const data = { parentID: 'ses_1', title: 'Review the API', agent: 'general', ...fields };
      work({ type: 'session.created', data: { sessionID, ...data } });
    },
    run: (type, sessionID) => {
      const full: ExecutionEvent['type'] = `session.execution.${type}`;
      work({ type: full, created: Date.now(), data: { sessionID } });
    },
    job: (info, status = 'running') => {
      work({ type: 'experimental.job.updated', data: { info: { ...info, status } } });
    },
    shellCreated: (command, metadata) => {
      const info = { id: `sh_${command}`, command, metadata, time: { started: Date.now() } };
      work({ type: 'shell.created', data: { info } });
    },
    exited: (command, end) => {
      work({ type: 'shell.exited', created: Date.now(), data: { id: `sh_${command}`, ...end } });
    },
  };
}

// Starts the Plugin and draws no Sidebar, as opencode does on a narrow screen.
function open(input: FakeHostInput = {}): ReturnType<typeof events> & {
  readonly fake: ReturnType<typeof fakeHost>;
  readonly toasts: ReadonlyArray<ToastOptions>;
  readonly titles: () => ReadonlyArray<string | undefined>;
  readonly stop: () => void;
} {
  const fake = fakeHost(input);
  const stop = start(fake.host, Pass, fakeGit().git);
  const titles = (): ReadonlyArray<string | undefined> => fake.toasts.map(({ title }) => title);
  return { ...events(fake), fake, toasts: fake.toasts, titles, stop };
}

const subagentJob = (childSessionID: string, agent: string, sessionID = 'ses_1'): FakeJob => ({
  kind: 'subagent',
  sessionID,
  childSessionID,
  agent,
  description: 'Review the API',
});

const wait = (seconds: number): void => {
  vi.advanceTimersByTime(seconds * 1000);
};

const GENERAL_STARTED = { title: 'General started', message: 'Review the API', variant: 'info' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the toasts of the subagents', () => {
  test('show the start and the end while opencode did not load the session', () => {
    const { created, run, toasts } = open();
    created('ses_a');
    run('started', 'ses_a');
    expect(toasts).toEqual([GENERAL_STARTED]);
    wait(42);
    run('succeeded', 'ses_a');
    expect(toasts.slice(1)).toEqual([
      { title: 'General done', message: 'Review the API · 42s', variant: 'success' },
    ]);
  });

  test.each(['failed', 'interrupted'] as const)('show nothing for the end %s', (type) => {
    const { created, run, toasts } = open();
    created('ses_a');
    run('started', 'ses_a');
    run(type, 'ses_a');
    expect(toasts).toEqual([GENERAL_STARTED]);
  });

  test('have the display name of the agent, also when the subagent wakes itself', () => {
    const { created, run, job, titles } = open();
    created('ses_a', { agent: 'code-review' });
    job(subagentJob('ses_a', 'Code Reviewer'));
    run('started', 'ses_a');
    run('succeeded', 'ses_a');
    job(subagentJob('ses_a', 'Code Reviewer'), 'completed');
    run('started', 'ses_a');
    expect(titles()).toEqual([
      'Code Reviewer started',
      'Code Reviewer done',
      'Code Reviewer started',
    ]);
  });

  test('have the name of the new agent after the agent of a subagent changes', () => {
    const { created, run, job, titles, fake } = open();
    created('ses_a', { agent: 'code-review' });
    job(subagentJob('ses_a', 'Code Reviewer'), 'completed');
    fake.work({
      type: 'session.agent.selected',
      data: { sessionID: 'ses_a', agent: 'explore' },
    });
    run('started', 'ses_a');
    expect(titles()).toEqual(['Explore started']);
  });

  test('have the time of the last run when a subagent runs again', () => {
    const { created, run, toasts } = open();
    created('ses_a');
    run('started', 'ses_a');
    wait(42);
    run('succeeded', 'ses_a');
    wait(100);
    run('started', 'ses_a');
    wait(75);
    run('succeeded', 'ses_a');
    expect(toasts.slice(2)).toEqual([
      GENERAL_STARTED,
      { title: 'General done', message: 'Review the API · 1m 15s', variant: 'success' },
    ]);
  });

  test('show nothing for a main session', () => {
    const { run, fake, toasts } = open();
    fake.work({ type: 'session.created', data: { sessionID: 'ses_1', title: 'Main' } });
    run('started', 'ses_1');
    run('succeeded', 'ses_1');
    expect(toasts).toEqual([]);
  });

  test('show a nested subagent', () => {
    const { created, run, toasts } = open();
    created('ses_a');
    created('ses_b', { parentID: 'ses_a', title: 'Find the callers', agent: 'explore' });
    run('started', 'ses_b');
    expect(toasts).toEqual([
      { title: 'Explore started', message: 'Find the callers', variant: 'info' },
    ]);
  });

  test('have the start of the session data when the subagent ran before the Plugin started', () => {
    const { run, toasts } = open({
      tree: () => ({ ses_a: subagent('Review the API', 'general', 30) }),
    });
    wait(12);
    run('succeeded', 'ses_a');
    expect(toasts).toEqual([
      { title: 'General done', message: 'Review the API · 42s', variant: 'success' },
    ]);
  });

  test('have no time when opencode has only the job of a subagent that ran before', () => {
    // After a resume, opencode loads the job of a nested subagent, but not its session and not the session above it.
    const nested = subagentJob('ses_c', 'General', 'ses_b');
    const { host, work, toasts } = fakeHost();
    const job = { list: (id: string) => (id === 'ses_1' ? [nested] : []) };
    start({ ...host, data: { ...host.data, job } }, Pass, fakeGit().git);
    events({ work }).run('succeeded', 'ses_c');
    expect(toasts).toEqual([
      { title: 'General done', message: 'Review the API', variant: 'success' },
    ]);
  });
});

describe('the toasts of the background shells', () => {
  test.each<[string, Omit<ShellExitedEvent['data'], 'id'>, ToastOptions]>([
    [
      'the exit code 0',
      { status: 'exited', exit: 0 },
      { title: 'Shell done', message: 'npm test · 12s', variant: 'success' },
    ],
    [
      'no exit code',
      { status: 'exited' },
      { title: 'Shell done', message: 'npm test · 12s', variant: 'success' },
    ],
    [
      'the exit code 3',
      { status: 'exited', exit: 3 },
      { title: 'Shell failed', message: 'npm test · exit code 3', variant: 'error' },
    ],
    [
      'a timeout',
      { status: 'timeout', exit: 143 },
      { title: 'Shell failed', message: 'npm test · timeout', variant: 'error' },
    ],
  ])('show the start and the end with %s', (_case, end, toast) => {
    const { job, exited, toasts } = open();
    job(shell('npm test', 0));
    wait(12);
    exited('npm test', end);
    expect(toasts).toEqual([
      { title: 'Shell started', message: 'npm test', variant: 'info' },
      toast,
    ]);
  });

  test('show nothing for a killed shell', () => {
    const { job, exited, titles } = open();
    job(shell('npm test', 0));
    exited('npm test', { status: 'killed', exit: 143 });
    expect(titles()).toEqual(['Shell started']);
  });

  test('show 1 start for 2 running events of 1 job', () => {
    const { shellCreated, job, titles } = open();
    shellCreated('npm test', { sessionID: 'ses_1', background: true });
    job(shell('npm test', 0));
    job(shell('npm test', 0));
    expect(titles()).toEqual(['Shell started']);
  });

  test('show a very short shell that has no running job', () => {
    const { shellCreated, job, exited, toasts } = open();
    shellCreated('npm test', { sessionID: 'ses_1', background: true });
    exited('npm test', { status: 'exited', exit: 3 });
    job(shell('npm test', 0), 'completed');
    expect(toasts).toEqual([
      { title: 'Shell started', message: 'npm test', variant: 'info' },
      { title: 'Shell failed', message: 'npm test · exit code 3', variant: 'error' },
    ]);
  });

  test('show nothing for a foreground shell and a !command', () => {
    const { shellCreated, job, exited, toasts } = open();
    shellCreated('npm test', { sessionID: 'ses_1' });
    exited('npm test', { status: 'exited', exit: 3 });
    // The job of a foreground shell gives an event only at its end.
    job(shell('npm test', 0), 'completed');
    shellCreated('git status', {});
    exited('git status', { status: 'exited', exit: 1 });
    expect(toasts).toEqual([]);
  });

  test('show the start when a foreground shell moves to the background', () => {
    const { shellCreated, job, exited, toasts } = open();
    shellCreated('npm test', { sessionID: 'ses_1' });
    wait(120);
    expect(toasts).toEqual([]);
    job(shell('npm test', 0));
    wait(5);
    exited('npm test', { status: 'exited', exit: 0 });
    // The time is that of the command, as in its row.
    expect(toasts).toEqual([
      { title: 'Shell started', message: 'npm test', variant: 'info' },
      { title: 'Shell done', message: 'npm test · 2m 05s', variant: 'success' },
    ]);
  });

  test('show the shell of a subagent', () => {
    const { created, job, titles } = open();
    created('ses_a');
    job(shell('npm test', 0, 'ses_a'));
    expect(titles()).toEqual(['Shell started']);
  });

  test('show the end of a shell that ran before the Plugin started', () => {
    const { exited, toasts } = open({ jobs: () => [shell('npm test', 30)] });
    wait(12);
    exited('npm test', { status: 'exited', exit: 0 });
    expect(toasts).toEqual([
      { title: 'Shell done', message: 'npm test · 42s', variant: 'success' },
    ]);
  });

  test('show a line break in a command as a space', () => {
    const { job, toasts } = open();
    job(shell('npm test\n  --watch', 0));
    expect(toasts.map(({ message }) => message)).toEqual(['npm test --watch']);
  });
});

// Sends 4 events that each give a toast.
const sendAll = ({ created, run, job, exited }: ReturnType<typeof events>): void => {
  created('ses_a');
  run('started', 'ses_a');
  run('succeeded', 'ses_a');
  job(shell('npm test', 0));
  exited('npm test', { status: 'exited', exit: 3 });
};
const ALL = ['General started', 'General done', 'Shell started', 'Shell failed'];

describe('the session on the screen', () => {
  test('gives the toasts of its family when it is the session of a subagent', () => {
    const opened = open({ route: () => ({ type: 'session', sessionID: 'ses_a' }) });
    sendAll(opened);
    expect(opened.titles()).toEqual(ALL);
  });

  test.each<[string, NonNullable<FakeHostInput['route']>]>([
    ['a different family', () => ({ type: 'session', sessionID: 'ses_2' })],
    ['the start page', () => ({ type: 'home' })],
    ['the page of a Plugin', () => ({ type: 'plugin', id: 'other', name: 'page' })],
  ])('gives no toast when it is %s', (_case, route) => {
    const opened = open({ route });
    sendAll(opened);
    expect(opened.toasts).toEqual([]);
  });

  test.each(['replace', 'append'])('gives the toasts with sidebarMode %o', (sidebarMode) => {
    const opened = open({ options: { sidebarMode } });
    sendAll(opened);
    expect(opened.titles()).toEqual(ALL);
  });

  test('gives the toasts while the Sidebar shows and after opencode hides it', async () => {
    const fake = fakeHost();
    const screen = await openSidebar(fake, fakeGit().git);
    sendAll(events(fake));
    screen.show(false);
    sendAll(events(fake));
    expect(fake.toasts.map(({ title }) => title)).toEqual([...ALL, ...ALL]);
    screen.destroy();
  });

  test('gives no toast with sidebar: false', () => {
    const opened = open({ options: { sidebar: false } });
    sendAll(opened);
    expect(opened.toasts).toEqual([]);
  });

  test('gives no toast after the Plugin stops, and no event handler stays', () => {
    const opened = open();
    opened.created('ses_a');
    opened.run('started', 'ses_a');
    opened.stop();
    opened.run('succeeded', 'ses_a');
    expect(opened.titles()).toEqual(['General started']);
    expect(opened.fake.handlerCount()).toBe(0);
  });
});
