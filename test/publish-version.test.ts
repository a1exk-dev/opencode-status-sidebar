import { expect, test, vi } from 'vitest';
import type { NpmState } from '../scripts/npm-state.ts';
import { publishVersion } from '../scripts/publish-version.ts';

const run = (publish: () => void, readState: () => Promise<NpmState>) =>
  publishVersion({
    target: '@a1exk-dev/a@1.1.0',
    publish,
    readState,
    successTimeoutMs: 5000,
    errorTimeoutMs: 20,
    retryMs: 1,
  });

const refuse = () => {
  throw new Error('Command failed: npm publish');
};

test('waits until npm shows the version after a publish', async () => {
  const readState = vi
    .fn<() => Promise<NpmState>>()
    .mockResolvedValueOnce('version-absent')
    .mockResolvedValue('version-found');
  await run(() => {}, readState);
  expect(readState).toHaveBeenCalledTimes(2);
});

test('passes after a failed publish when npm has the version', async () => {
  const readState = vi
    .fn<() => Promise<NpmState>>()
    .mockResolvedValueOnce('version-absent')
    .mockResolvedValue('version-found');
  await expect(run(refuse, readState)).resolves.toBeUndefined();
});

test('fails with the publish error at the short time limit when npm does not have the version', async () => {
  await expect(run(refuse, () => Promise.resolve('version-absent'))).rejects.toThrow(
    'Command failed: npm publish. npm did not show @a1exk-dev/a@1.1.0 in 0.02 seconds.',
  );
});
