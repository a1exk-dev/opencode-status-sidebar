import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ShellExitedEvent } from '../src/host.ts';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import type { FakeJob } from './fake-host.ts';
import { fakeHost } from './fake-host.ts';
import type { ToastOptions } from './fakes.ts';
import { shell, subagent } from './open-agents.tsx';
import { openSidebar } from './open-sidebar.tsx';
import type { FakeHostInput } from './open-toasts.tsx';
import {
  events,
  GENERAL_STARTED,
  openToasts,
  stopTime,
  subagentJob,
  wait,
} from './open-toasts.tsx';

beforeEach(stopTime);

afterEach(() => {
  vi.useRealTimers();
});

describe('the toasts of the subagents', () => {
  test('show the start and the end while opencode did not load the session', () => {
    const { created, run, toasts } = openToasts();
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
    const { created, run, toasts } = openToasts();
    created('ses_a');
    run('started', 'ses_a');
    run(type, 'ses_a');
    wait(10);
    expect(toasts).toEqual([GENERAL_STARTED]);
  });

  test('have the display name of the agent, also when the subagent wakes itself', () => {
    const { created, run, job, titles } = openToasts();
    created('ses_a', { agent: 'code-review' });
    job(subagentJob('ses_a', 'Code Reviewer'));
    run('started', 'ses_a');
    wait(2);
    run('succeeded', 'ses_a');
    job(subagentJob('ses_a', 'Code Reviewer'), 'completed');
    wait(2);
    run('started', 'ses_a');
    expect(titles()).toEqual([
      'Code Reviewer started',
      'Code Reviewer done',
      'Code Reviewer started',
    ]);
  });

  test('have the name of the new agent after the agent of a subagent changes', () => {
    const { created, run, job, titles, fake } = openToasts();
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
    const { created, run, toasts } = openToasts();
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
    const { run, fake, toasts } = openToasts();
    fake.work({ type: 'session.created', data: { sessionID: 'ses_1', title: 'Main' } });
    run('started', 'ses_1');
    run('succeeded', 'ses_1');
    expect(toasts).toEqual([]);
  });

  test('show a nested subagent', () => {
    const { created, run, toasts } = openToasts();
    created('ses_a');
    created('ses_b', { parentID: 'ses_a', title: 'Find the callers', agent: 'explore' });
    run('started', 'ses_b');
    expect(toasts).toEqual([
      { title: 'Explore started', message: 'Find the callers', variant: 'info' },
    ]);
  });

  test('have the start of the session data when the subagent ran before the Plugin started', () => {
    const { run, toasts } = openToasts({
      tree: () => ({ ses_a: subagent('Review the API', 'general', 30) }),
    });
    wait(12);
    run('succeeded', 'ses_a');
    expect(toasts).toEqual([
      { title: 'General done', message: 'Review the API · 42s', variant: 'success' },
    ]);
  });

  test('show the start and the end when opencode has no job list', () => {
    const { created, run, titles } = openToasts({ jobs: 'absent' });
    created('ses_a');
    run('started', 'ses_a');
    wait(2);
    run('succeeded', 'ses_a');
    expect(titles()).toEqual(['General started', 'General done']);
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
    const { job, exited, toasts } = openToasts();
    job(shell('npm test', 0));
    wait(12);
    exited('npm test', end);
    expect(toasts).toEqual([
      { title: 'Shell started', message: 'npm test', variant: 'info' },
      toast,
    ]);
  });

  test('show nothing for a killed shell', () => {
    const { job, exited, titles } = openToasts();
    job(shell('npm test', 0));
    exited('npm test', { status: 'killed', exit: 143 });
    wait(10);
    expect(titles()).toEqual(['Shell started']);
  });

  test('show 1 start for 2 running events of 1 job', () => {
    const { shellCreated, job, titles } = openToasts();
    shellCreated('npm test', { sessionID: 'ses_1', background: true });
    job(shell('npm test', 0));
    job(shell('npm test', 0));
    wait(10);
    expect(titles()).toEqual(['Shell started']);
  });

  test('show a very short shell that has no running job', () => {
    const { shellCreated, job, exited, toasts } = openToasts();
    shellCreated('npm test', { sessionID: 'ses_1', background: true });
    exited('npm test', { status: 'exited', exit: 3 });
    job(shell('npm test', 0), 'completed');
    wait(2);
    expect(toasts).toEqual([
      { title: 'Shell started', message: 'npm test', variant: 'info' },
      { title: 'Shell failed', message: 'npm test · exit code 3', variant: 'error' },
    ]);
  });

  test('show nothing for a foreground shell and a !command', () => {
    const { shellCreated, job, exited, toasts } = openToasts();
    shellCreated('npm test', { sessionID: 'ses_1' });
    exited('npm test', { status: 'exited', exit: 3 });
    // The job of a foreground shell gives an event only at its end.
    job(shell('npm test', 0), 'completed');
    shellCreated('git status', {});
    exited('git status', { status: 'exited', exit: 1 });
    expect(toasts).toEqual([]);
  });

  test('show the start when a foreground shell moves to the background', () => {
    const { shellCreated, job, exited, toasts } = openToasts();
    shellCreated('npm test', { sessionID: 'ses_1' });
    wait(120);
    expect(toasts).toEqual([]);
    job(shell('npm test', 0));
    wait(5);
    exited('npm test', { status: 'exited', exit: 0 });
    // The start event is the move. The row in the Sidebar shows the time of the command.
    expect(toasts).toEqual([
      { title: 'Shell started', message: 'npm test', variant: 'info' },
      { title: 'Shell done', message: 'npm test · 5s', variant: 'success' },
    ]);
  });

  test('show the shell of a subagent', () => {
    const { created, job, titles } = openToasts();
    created('ses_a');
    job(shell('npm test', 0, 'ses_a'));
    expect(titles()).toEqual(['Shell started']);
  });

  test('show the end of a shell that ran before the Plugin started', () => {
    const { exited, toasts } = openToasts({ jobs: () => [shell('npm test', 30)] });
    wait(12);
    exited('npm test', { status: 'exited', exit: 0 });
    expect(toasts).toEqual([
      { title: 'Shell done', message: 'npm test · 42s', variant: 'success' },
    ]);
  });

  test('show the end of such a shell when opencode removes its job before the end event', () => {
    const [jobs, setJobs] = createSignal<ReadonlyArray<FakeJob>>([]);
    const { job, exited, toasts } = openToasts({ jobs });
    // opencode loads the job list some time after the start.
    setJobs([shell('npm test', 30)]);
    wait(12);
    setJobs([]);
    job(shell('npm test', 30), 'completed');
    exited('npm test', { status: 'exited', exit: 0 });
    expect(toasts).toEqual([
      { title: 'Shell done', message: 'npm test · 42s', variant: 'success' },
    ]);
  });

  test('show the start of a shell that is in the job list before its event', () => {
    const [jobs, setJobs] = createSignal<ReadonlyArray<FakeJob>>([]);
    const { job, titles } = openToasts({ jobs });
    setJobs([shell('npm test', 0)]);
    job(shell('npm test', 0));
    expect(titles()).toEqual(['Shell started']);
  });

  test('show a line break in a command as a space', () => {
    const { job, toasts } = openToasts();
    job(shell('npm test\n  --watch', 0));
    expect(toasts.map(({ message }) => message)).toEqual(['npm test --watch']);
  });
});

// Sends 4 events that each give a toast, with the time for each toast.
const sendAll = ({ created, run, job, exited }: ReturnType<typeof events>): void => {
  created('ses_a');
  run('started', 'ses_a');
  wait(2);
  run('succeeded', 'ses_a');
  wait(2);
  job(shell('npm test', 0));
  wait(2);
  exited('npm test', { status: 'exited', exit: 3 });
  wait(2);
};
const ALL = ['General started', 'General done', 'Shell started', 'Shell failed'];

describe('the session on the screen', () => {
  test('gives the toasts of its family when it is the session of a subagent', () => {
    const opened = openToasts({ route: () => ({ type: 'session', sessionID: 'ses_a' }) });
    sendAll(opened);
    expect(opened.titles()).toEqual(ALL);
  });

  test.each<[string, NonNullable<FakeHostInput['route']>]>([
    ['a different family', () => ({ type: 'session', sessionID: 'ses_2' })],
    ['the start page', () => ({ type: 'home' })],
    ['the page of a Plugin', () => ({ type: 'plugin', id: 'other', name: 'page' })],
  ])('gives no toast when it is %s', (_case, route) => {
    const opened = openToasts({ route });
    sendAll(opened);
    expect(opened.toasts).toEqual([]);
  });

  test.each(['replace', 'append'])('gives the toasts with sidebarMode %o', (sidebarMode) => {
    const opened = openToasts({ options: { sidebarMode } });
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

  test.each<[string, FakeHostInput]>([
    ['sidebar: false', { options: { sidebar: false } }],
    ['Agents & shells off', { options: { plugins: { agents: { enabled: false } } } }],
  ])('gives the toasts with %s', (_case, input) => {
    const opened = openToasts(input);
    sendAll(opened);
    expect(opened.titles()).toEqual(ALL);
  });

  test('gives no toast after the Plugin stops, and no event handler stays', () => {
    const opened = openToasts();
    opened.created('ses_a');
    opened.run('started', 'ses_a');
    opened.stop();
    opened.run('succeeded', 'ses_a');
    wait(10);
    expect(opened.titles()).toEqual(['General started']);
    expect(opened.fake.handlerCount()).toBe(0);
  });
});
