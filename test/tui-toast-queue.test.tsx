import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { shell } from './open-agents.tsx';
import { openSidebar } from './open-sidebar.tsx';
import type { FakeHostInput } from './open-toasts.tsx';
import { events, GENERAL_STARTED, openToasts, stopTime, wait } from './open-toasts.tsx';

type Opened = ReturnType<typeof openToasts>;

const NAMES = ['Review the API', 'Review the tests', 'Find the callers', 'Read the docs', 'Fix it'];

// Starts `count` subagents in one step.
const id = (index: number): string => `ses_sub_${index}`;
const startSubagents = ({ created, run }: Opened, count: number): void => {
  for (const [index, title] of NAMES.slice(0, count).entries()) {
    created(id(index), { title });
    run('started', id(index));
  }
};

// Shows a toast, so that each toast of the next 2 seconds waits. Gives the toasts after it.
function openBusy(input?: Parameters<typeof openToasts>[0]): Opened & {
  readonly next: () => ReadonlyArray<unknown>;
} {
  const opened = openToasts(input);
  opened.job(shell('first', 0));
  expect(opened.titles()).toEqual(['Shell started']);
  return { ...opened, next: () => opened.toasts.slice(1) };
}

beforeEach(stopTime);

afterEach(() => {
  vi.useRealTimers();
});

describe('many toasts at the same time', () => {
  test('show the first toast immediately, and 1 merged toast 2 seconds later', () => {
    const opened = openToasts();
    startSubagents(opened, 5);
    expect(opened.toasts).toEqual([GENERAL_STARTED]);
    wait(1.999);
    expect(opened.toasts).toHaveLength(1);
    wait(0.001);
    expect(opened.toasts.slice(1)).toEqual([
      {
        title: '4 subagents started',
        message: 'Review the tests, Find the callers, …',
        variant: 'info',
      },
    ]);
    wait(60);
    expect(opened.toasts).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('show a toast immediately when the last toast is 2 seconds old', () => {
    const { next, job } = openBusy();
    wait(2);
    job(shell('npm test', 0));
    expect(next()).toEqual([{ title: 'Shell started', message: 'npm test', variant: 'info' }]);
  });

  test('do not merge the subagents with the shells', () => {
    const opened = openBusy();
    startSubagents(opened, 2);
    opened.job(shell('npm test', 0));
    wait(2);
    const merged = {
      title: '2 subagents started',
      message: 'Review the API, Review the tests',
      variant: 'info',
    };
    expect(opened.next()).toEqual([merged]);
    wait(2);
    expect(opened.next()).toEqual([
      merged,
      { title: 'Shell started', message: 'npm test', variant: 'info' },
    ]);
  });

  test('show the failures, then the finishes, then the starts', () => {
    const opened = openToasts();
    const { job, exited, run } = opened;
    startSubagents(opened, 3);
    for (const command of ['a', 'b', 'c']) {
      job(shell(command, 0));
    }
    wait(6);
    const before = opened.toasts.length;
    job(shell('d', 0));
    job(shell('e', 0));
    for (const index of [0, 1, 2]) {
      run('succeeded', id(index));
    }
    exited('c', { status: 'exited', exit: 0 });
    exited('a', { status: 'exited', exit: 3 });
    exited('b', { status: 'timeout' });
    wait(8);
    expect(opened.toasts.slice(before)).toEqual([
      { title: 'Shell started', message: 'd', variant: 'info' },
      { title: '2 shells failed', message: 'a, b', variant: 'error' },
      {
        title: '3 subagents done',
        message: 'Review the API, Review the tests, …',
        variant: 'success',
      },
      { title: 'Shell done', message: 'c · 6s', variant: 'success' },
      { title: 'Shell started', message: 'e', variant: 'info' },
    ]);
  });
});

describe('a task that ends before its start shows', () => {
  test.each([
    ['succeeded', ['General done']],
    ['failed', []],
    ['interrupted', []],
  ] as const)('gives no start toast when the subagent %s', (type, titles) => {
    const opened = openBusy();
    startSubagents(opened, 1);
    opened.run(type, id(0));
    wait(10);
    expect(opened.titles().slice(1)).toEqual(titles);
  });

  test.each([
    ['ends', { status: 'exited', exit: 0 }, ['Shell done']],
    ['fails', { status: 'exited', exit: 3 }, ['Shell failed']],
    ['is killed', { status: 'killed' }, []],
  ] as const)('gives no start toast when the shell %s', (_case, end, titles) => {
    const opened = openBusy();
    opened.job(shell('npm test', 0));
    opened.exited('npm test', end);
    wait(10);
    expect(opened.titles().slice(1)).toEqual(titles);
  });

  test('is not in the merged toast', () => {
    const opened = openBusy();
    startSubagents(opened, 3);
    opened.run('interrupted', id(1));
    wait(2);
    expect(opened.next()).toEqual([
      {
        title: '2 subagents started',
        message: 'Review the API, Find the callers',
        variant: 'info',
      },
    ]);
  });

  test('counts 1 time when it runs and finishes 2 times', () => {
    const opened = openBusy();
    startSubagents(opened, 1);
    opened.run('succeeded', id(0));
    opened.run('started', id(0));
    wait(1);
    opened.run('succeeded', id(0));
    wait(10);
    expect(opened.next()).toEqual([
      { title: 'General done', message: 'Review the API · 1s', variant: 'success' },
    ]);
  });
});

describe('a long name', () => {
  const long = 'x'.repeat(61);
  const cut = `${'x'.repeat(59)}…`;

  test('has a maximum of 60 columns, and the details after it stay complete', () => {
    const { job, exited, toasts } = openToasts();
    job(shell('y'.repeat(60), 0));
    wait(2);
    job(shell(long, 0));
    wait(2);
    exited(long, { status: 'exited', exit: 3 });
    expect(toasts.map(({ message }) => message)).toEqual([
      'y'.repeat(60),
      cut,
      `${cut} · exit code 3`,
    ]);
  });

  test('has the same maximum in a merged toast', () => {
    const { job, next } = openBusy();
    job(shell(long, 0));
    job(shell('npm test', 0));
    wait(2);
    expect(next()).toEqual([
      { title: '2 shells started', message: `${cut}, npm test`, variant: 'info' },
    ]);
  });
});

describe('the opencode toast "Session failed"', () => {
  test.each([
    ['the main session', 'ses_1'],
    ['a session of a different family', 'ses_2'],
    ['a subagent', id(0)],
  ])('has 2 seconds on the screen after a failure of %s', (_case, sessionID) => {
    const opened = openToasts();
    opened.created(id(0));
    opened.run('failed', sessionID);
    opened.job(shell('npm test', 0));
    wait(1.999);
    expect(opened.toasts).toEqual([]);
    wait(0.001);
    expect(opened.titles()).toEqual(['Shell started']);
  });

  test('starts a new wait for the toasts that already wait', () => {
    const opened = openBusy();
    opened.job(shell('npm test', 0));
    wait(1.5);
    opened.run('failed', 'ses_2');
    wait(1.999);
    expect(opened.next()).toEqual([]);
    wait(0.001);
    expect(opened.next()).toHaveLength(1);
  });

  test.each(['provider.free-limit', 'provider.go-limit', 'provider.go-access'])(
    'does not show for the error %s, so no toast waits',
    (error) => {
      const opened = openToasts();
      opened.run('failed', 'ses_1', error);
      opened.job(shell('npm test', 0));
      expect(opened.titles()).toEqual(['Shell started']);
    },
  );
});

type Route = ReturnType<NonNullable<FakeHostInput['route']>>;

describe('a change of the page while a toast waits', () => {
  const main: Route = { type: 'session', sessionID: 'ses_1' };
  const openPages = (): ReturnType<typeof openBusy> & { readonly go: (route: Route) => void } => {
    const [route, setRoute] = createSignal<Route>(main);
    const opened = openBusy({ route });
    startSubagents(opened, 1);
    return { ...opened, go: setRoute };
  };

  test.each<[string, Route]>([
    ['a different family', { type: 'session', sessionID: 'ses_2' }],
    ['the start page', { type: 'home' }],
    ['the page of a Plugin', { type: 'plugin', id: 'other', name: 'page' }],
  ])('removes the toast for %s, also when the user comes back', (_case, route) => {
    const { go, next } = openPages();
    go(route);
    go(main);
    wait(10);
    expect(next()).toEqual([]);
  });

  test('keeps the toast from the main session to its subagent and back', () => {
    const { go, next } = openPages();
    go({ type: 'session', sessionID: id(0) });
    go(main);
    wait(2);
    expect(next()).toEqual([GENERAL_STARTED]);
  });

  test('does nothing after the Plugin stops', () => {
    const { stop, next } = openPages();
    stop();
    expect(vi.getTimerCount()).toBe(0);
    wait(10);
    expect(next()).toEqual([]);
  });
});

const warningFor = (name: string, expected: string): string =>
  `"${name}" must be ${expected}. The Plugin ignores this value in cli.json.`;
const SIDEBAR_WARNING = warningFor('sidebar', 'true or false');
const ORDER_WARNING = warningFor('order', 'a list of Sidebar plugin ids');
const INCORRECT = { sidebar: 'no', order: 'mcp' };

// opencode draws only the newest toast. Gives its message at the start of each period of 2 seconds and just before its end.
function watchScreen({ toasts }: Pick<Opened, 'toasts'>, periods: number) {
  return Array.from({ length: periods }, () => {
    const start = toasts.at(-1)?.message;
    wait(1.999);
    const end = toasts.at(-1)?.message;
    wait(0.001);
    return [start, end];
  });
}

describe('the warnings for incorrect options', () => {
  test('stay on the screen for 2 seconds each, before the toast of a shell that starts early', () => {
    const opened = openToasts({ options: INCORRECT });
    opened.job(shell('npm test', 0));
    expect(watchScreen(opened, 3)).toEqual([
      [SIDEBAR_WARNING, SIDEBAR_WARNING],
      [ORDER_WARNING, ORDER_WARNING],
      ['npm test', 'npm test'],
    ]);
  });

  test('stay, and only the toasts of the shells go away, after a change of toasts to off', async () => {
    const opened = openToasts({ options: INCORRECT });
    opened.job(shell('npm test', 0));
    await opened.fake.saveSettings({ 'plugins.agents.toasts': false });
    wait(10);
    expect(opened.toasts.map(({ message }) => message)).toEqual([SIDEBAR_WARNING, ORDER_WARNING]);
  });

  test('do not show after the Plugin stops', () => {
    const opened = openToasts({ options: INCORRECT });
    opened.stop();
    expect(vi.getTimerCount()).toBe(0);
    expect(opened.toasts).toHaveLength(1);
  });
});

// Clicks 3 times on the title row of `Context`.
async function openFailed(options: FakeHostInput['options'] = {}) {
  const fake = fakeHost({ options, write: 'rejects' });
  const screen = await openSidebar(fake, fakeGit().git);
  await screen.frame();
  for (let click = 0; click < 3; click += 1) {
    await screen.slowClick(2, 4);
  }
  // Lets each rejection reach its handler.
  await screen.frame();
  screen.destroy();
  return { ...events(fake), ...fake };
}

describe('the error for a failed write', () => {
  const ERROR = 'opencode-status-sidebar did not save the fold state.';

  test('shows also with toasts: false', async () => {
    const { toasts } = await openFailed({ plugins: { agents: { toasts: false } } });
    expect(toasts[0]).toMatchObject({ variant: 'error', message: ERROR });
  });

  test('waits for the warnings, shows 1 time, and shows before the toast of a shell', async () => {
    const opened = await openFailed(INCORRECT);
    opened.job(shell('npm test', 0));
    expect(watchScreen(opened, 4)).toEqual([
      [SIDEBAR_WARNING, SIDEBAR_WARNING],
      [ORDER_WARNING, ORDER_WARNING],
      [ERROR, ERROR],
      ['npm test', 'npm test'],
    ]);
  });
});
