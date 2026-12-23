import { describe, expect, test } from 'vitest';
import { foldState } from '../src/sidebar/fold-state.ts';
import { fakeStorage, fakeToast, settleWrites } from './fakes.ts';

describe('foldState', () => {
  test('gives the new fold state of a Sidebar plugin after a toggle', async () => {
    const { toast } = fakeToast();
    const state = foldState(fakeStorage(), toast);
    state.toggle('todo', true);
    await settleWrites();
    expect(state.folded()).toEqual({ todo: true });
  });

  test('shows an error toast when the host cannot save the fold state', async () => {
    const { toast, toasts } = fakeToast();
    foldState(fakeStorage(new Map(), 'rejects'), toast).toggle('todo', true);
    await settleWrites();
    expect(toasts).toEqual([
      {
        variant: 'error',
        title: 'opencode-status-sidebar',
        message: 'opencode-status-sidebar did not save the fold state.',
      },
    ]);
  });
});
