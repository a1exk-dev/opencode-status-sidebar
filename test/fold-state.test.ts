import { createRoot } from 'solid-js';
import { expect, test } from 'vitest';
import { foldState } from '../src/sidebar/fold-state.ts';
import { fakeStorage, fakeToast, settleWrites } from './fakes.ts';

test('shows an error toast when the host cannot save the fold state', async () => {
  const { toast, toasts } = fakeToast();
  const host = {
    data: { session: { family: () => [] } },
    storage: fakeStorage(new Map(), 'rejects'),
    ui: { toast },
  };
  createRoot(() => foldState(host, () => new Map())).toggle('ses_1', 'todo', true);
  await settleWrites();
  expect(toasts).toEqual([
    {
      variant: 'error',
      title: 'opencode-status-sidebar',
      message: 'opencode-status-sidebar did not save the fold state.',
    },
  ]);
});
