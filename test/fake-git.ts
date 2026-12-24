import type { RunGit } from '../src/header/run-git.ts';

type GitCall = { readonly args: ReadonlyArray<string>; readonly cwd: string };

// The output of a command, or undefined when the command fails.
type Output = string | undefined;

// The output of the 2 commands for one folder. A promise gives the output later.
type Repo = {
  readonly status: Output | Promise<Output>;
  readonly numstat?: Output | Promise<Output>;
};

// A git runner that gives a fixed output for each folder. In each other folder, git fails, as in a folder with no repo.
// Like `runGit`, it gives undefined at once when the signal aborts.
export function fakeGit(repos: Readonly<Record<string, Repo>> = {}): {
  readonly git: RunGit;
  readonly calls: Array<GitCall>;
  // The folders of the processes that the Plugin stopped.
  readonly stopped: Array<string>;
} {
  const calls: Array<GitCall> = [];
  const stopped: Array<string> = [];
  return {
    calls,
    stopped,
    git: async (args, { cwd, signal }) => {
      calls.push({ args, cwd });
      const aborted = Promise.withResolvers<undefined>();
      const stop = (): void => {
        stopped.push(cwd);
        aborted.resolve(undefined);
      };
      signal.addEventListener('abort', stop);
      const repo = repos[cwd];
      const output = args.includes('status') ? repo?.status : repo?.numstat;
      const result = await Promise.race([output, aborted.promise]);
      signal.removeEventListener('abort', stop);
      return result;
    },
  };
}
