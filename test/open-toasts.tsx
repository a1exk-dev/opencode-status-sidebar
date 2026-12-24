import { vi } from 'vitest';
import type { ExecutionEvent, JobEvent, ShellCreatedEvent, ShellExitedEvent } from '../src/host.ts';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import type { FakeJob } from './fake-host.ts';
import { fakeHost } from './fake-host.ts';
import type { ToastOptions } from './fakes.ts';
import { NOW } from './open-agents.tsx';

export type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;
type ShellMetadata = ShellCreatedEvent['data']['info']['metadata'];
type SessionFields = {
  readonly parentID?: string;
  readonly title?: string;
  readonly agent?: string;
};

// The functions that send the events as opencode does. The time of an event is the time of the test.
export function events({ work }: Pick<ReturnType<typeof fakeHost>, 'work'>): {
  readonly created: (sessionID: string, fields?: SessionFields) => void;
  readonly run: (
    type: 'started' | 'succeeded' | 'failed' | 'interrupted',
    sessionID: string,
    // The type of the error of a failed run.
    error?: string,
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
    run: (type, sessionID, error = 'provider.rate-limit') => {
      const full: ExecutionEvent['type'] = `session.execution.${type}`;
      const data = type === 'failed' ? { sessionID, error: { type: error } } : { sessionID };
      work({ type: full, created: Date.now(), data });
    },
    job: (info, status = 'running') => {
      const data = { info: { ...info, status } };
      work({ type: 'experimental.job.updated', created: Date.now(), data });
    },
    shellCreated: (command, metadata) => {
      const info = { id: `sh_${command}`, command, metadata };
      work({ type: 'shell.created', created: Date.now(), data: { info } });
    },
    exited: (command, end) => {
      work({ type: 'shell.exited', created: Date.now(), data: { id: `sh_${command}`, ...end } });
    },
  };
}

// Starts the Plugin and draws no Sidebar, as opencode does on a narrow screen.
export function openToasts(input: FakeHostInput = {}): ReturnType<typeof events> & {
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

export const subagentJob = (
  childSessionID: string,
  agent: string,
  sessionID = 'ses_1',
): FakeJob => ({
  kind: 'subagent',
  sessionID,
  childSessionID,
  agent,
  description: 'Review the API',
});

export const wait = (seconds: number): void => {
  vi.advanceTimersByTime(seconds * 1000);
};

export const GENERAL_STARTED = {
  title: 'General started',
  message: 'Review the API',
  variant: 'info',
};

// Moves the time only with `wait`.
export const stopTime = (): void => {
  vi.useFakeTimers({
    toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    now: NOW,
  });
};
