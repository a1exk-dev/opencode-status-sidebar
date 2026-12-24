import { expect, test, vi } from 'vitest';
import type { NpmState } from '../scripts/npm-state.ts';
import { waitForVersion } from '../scripts/wait-for-version.ts';

const wait = (readState: () => Promise<NpmState>, timeoutMs: number) =>
  waitForVersion({ target: '@a1exk-dev/a@1.1.0', readState, timeoutMs, retryMs: 1 });

test('waits until npm shows the version', async () => {
  const readState = vi
    .fn<() => Promise<NpmState>>()
    .mockResolvedValueOnce('version-absent')
    .mockResolvedValue('version-found');
  await wait(readState, 5000);
  expect(readState).toHaveBeenCalledTimes(2);
});

test('continues to wait after a temporary npm error', async () => {
  const readState = vi
    .fn<() => Promise<NpmState>>()
    .mockRejectedValueOnce(new Error('fetch failed'))
    .mockResolvedValue('version-found');
  await wait(readState, 5000);
  expect(readState).toHaveBeenCalledTimes(2);
});

test('fails at the time limit when npm does not show the version', async () => {
  await expect(wait(() => Promise.resolve('version-absent'), 20)).rejects.toThrow(
    /^npm did not show @a1exk-dev\/a@1\.1\.0 in 0\.02 seconds\.$/,
  );
});

test('names the last npm error at the time limit', async () => {
  await expect(wait(() => Promise.reject(new Error('fetch failed')), 20)).rejects.toThrow(
    'npm did not show @a1exk-dev/a@1.1.0 in 0.02 seconds. The last error: fetch failed',
  );
});
