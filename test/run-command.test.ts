import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { runCommand, stopCommands } from '../scripts/run-command.ts';

// The container of this repo has no `ps`. Without `ps`, a command ends, but the processes below it continue.
const withPs = test.skipIf(spawnSync('ps', ['-A']).error !== undefined);

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'run-command-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

// A shell that ignores SIGTERM and waits for a process below it. It writes the PID of that process to a file.
const runStubborn = (timeoutMs: number) =>
  runCommand('The step failed', ['sh', '-c', 'trap "" TERM; sleep 60 & echo $! > pid; wait'], {
    cwd: folder,
    timeoutMs,
  });

const childPid = (): string => {
  const file = join(folder, 'pid');
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
};

async function childRuns(): Promise<boolean> {
  const table = await runCommand('ps failed', ['ps', '-A', '-o', 'pid=,stat='], {
    timeoutMs: 5000,
  });
  // The state Z is a process that ended.
  return table.split('\n').some((row) => {
    const [pid, state] = row.trim().split(/\s+/);
    return pid === childPid() && state?.startsWith('Z') === false;
  });
}

test('gives the output of a command', async () => {
  expect(await runCommand('The step failed', ['echo', 'a'], { timeoutMs: 5000 })).toBe('a\n');
});

test('names the step and the cause when a command fails', async () => {
  const run = runCommand('The step failed', ['sh', '-c', 'echo cause >&2; exit 3'], {
    timeoutMs: 5000,
  });
  await expect(run).rejects.toThrow(/^The step failed: [\s\S]*cause/);
});

withPs(
  'ends a command that ignores SIGTERM at the time limit, with the processes below it',
  async () => {
    await expect(runStubborn(500)).rejects.toThrow(
      'The step failed: sh gave no result in 0.5 seconds.',
    );
    expect(childPid()).not.toBe('');
    await expect.poll(childRuns).toBe(false);
  },
);

withPs('stops each command that runs, with the processes below it', async () => {
  const failure = expect(runStubborn(60_000)).rejects.toThrow('The step failed');
  await expect.poll(childRuns).toBe(true);
  stopCommands();
  await failure;
  await expect.poll(childRuns).toBe(false);
});
