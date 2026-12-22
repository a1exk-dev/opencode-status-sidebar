import type { GitState } from './git-state.ts';
import { parseGit } from './parse-git.ts';
import type { RunGit } from './run-git.ts';

// `--no-optional-locks` lets a git command of the user or the agent run at the same time.
const STATUS = ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '--show-stash'];
const NUMSTAT = ['--no-optional-locks', 'diff', '--numstat', 'HEAD'];

const LIMIT_MS = 5000;

export type GitSources = {
  readonly git: RunGit;
  // Tells if a folder is in a linked worktree. The promise settles when `signal` aborts.
  readonly isWorktree: (directory: string, signal: AbortSignal) => Promise<boolean>;
};

// Gives the value of a promise, or undefined when the promise rejects.
async function valueOf<Value>(promise: Promise<Value>): Promise<Value | undefined> {
  try {
    return await promise;
  } catch {
    return undefined;
  }
}

// Reads the git state of a folder. Gives undefined when there is no repo, when git fails, and when git runs for more
// than 5 seconds. `cancel` stops the git processes.
export async function readGitState(
  directory: string,
  sources: GitSources,
  cancel: AbortSignal,
): Promise<GitState | undefined> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), LIMIT_MS);
  const signal = AbortSignal.any([cancel, limit.signal]);
  const run = async (args: ReadonlyArray<string>): Promise<string | undefined> =>
    await sources.git(args, { cwd: directory, signal });
  const runBoth = async (): Promise<ReadonlyArray<string | undefined>> => {
    const outputs = await Promise.all([run(STATUS), run(NUMSTAT)]);
    // A git process that `signal` stops gives undefined, as a git process that fails. A state with no changed lines is
    // correct only when `git diff` fails, for example before the first commit.
    signal.throwIfAborted();
    return outputs;
  };
  // When opencode does not tell if the folder is in a worktree, the git state still shows.
  const [outputs, worktree] = await Promise.all([
    valueOf(runBoth()),
    valueOf(sources.isWorktree(directory, signal)),
  ]);
  clearTimeout(timer);
  const [status, numstat] = outputs ?? [];
  return status === undefined
    ? undefined
    : { ...parseGit(status, numstat), worktree: worktree ?? false };
}
