import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { shell } from './open-agents.tsx';
import { openToasts, stopTime, wait } from './open-toasts.tsx';

const TOASTS = 'plugins.agents.toasts';

beforeEach(stopTime);

afterEach(() => {
  vi.useRealTimers();
});

test('sidebar off and on keeps the name and the time of a subagent that runs', async () => {
  const { created, run, toasts, fake } = openToasts();
  created('ses_a');
  run('started', 'ses_a');
  wait(20);
  await fake.saveSettings({ sidebar: false });
  wait(20);
  await fake.saveSettings({ sidebar: undefined });
  wait(2);
  run('succeeded', 'ses_a');
  expect(toasts.slice(1)).toEqual([
    { title: 'General done', message: 'Review the API · 42s', variant: 'success' },
  ]);
});

test('toasts: false gives no toast for a subagent or a shell', () => {
  const { created, run, job, exited, toasts } = openToasts({
    options: { plugins: { agents: { toasts: false } } },
  });
  created('ses_a');
  run('started', 'ses_a');
  job(shell('npm test', 0));
  wait(10);
  run('succeeded', 'ses_a');
  exited('npm test', { status: 'exited', exit: 3 });
  wait(10);
  expect(toasts).toEqual([]);
});

test('an incorrect option gives its warning toast, also with a saved false', () => {
  const { toasts } = openToasts({
    options: { plugins: { agents: { toasts: 'no' } } },
    settings: { [TOASTS]: false },
  });
  expect(toasts).toEqual([
    {
      variant: 'warning',
      title: 'opencode-status-sidebar',
      message:
        '"plugins.agents.toasts" must be true or false. The Plugin ignores this value in cli.json.',
    },
  ]);
});

describe('a change of toasts to off while opencode runs', () => {
  test('removes the toasts that wait, also after a change back to on', async () => {
    const { created, run, job, titles, fake } = openToasts();
    job(shell('npm test', 0));
    created('ses_a');
    run('started', 'ses_a');
    await fake.saveSettings({ [TOASTS]: false });
    await fake.saveSettings({ [TOASTS]: undefined });
    wait(10);
    expect(titles()).toEqual(['Shell started']);
  });

  test('keeps the name and the time of the work that starts before the change back to on', async () => {
    const { created, run, job, exited, toasts, fake } = openToasts({
      settings: { [TOASTS]: false },
    });
    created('ses_a');
    run('started', 'ses_a');
    job(shell('npm test', 0));
    wait(12);
    await fake.saveSettings({ [TOASTS]: undefined });
    run('succeeded', 'ses_a');
    wait(2);
    exited('npm test', { status: 'exited', exit: 0 });
    expect(toasts).toEqual([
      { title: 'General done', message: 'Review the API · 12s', variant: 'success' },
      { title: 'Shell done', message: 'npm test · 14s', variant: 'success' },
    ]);
  });
});
