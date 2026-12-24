import { execFile } from 'node:child_process';

// Runs git in the folder `cwd` and gives its output. Gives undefined when git fails or when `signal` stops the process.
export type RunGit = (
  args: ReadonlyArray<string>,
  options: { readonly cwd: string; readonly signal: AbortSignal },
) => Promise<string | undefined>;

export const runGit: RunGit = async (args, { cwd, signal }) =>
  await new Promise((resolve) => {
    // A repo with many changed files gives more output than the default limit of 1 MiB.
    const options = { cwd, signal, maxBuffer: Number.POSITIVE_INFINITY };
    execFile('git', args, options, (error, stdout) => {
      resolve(error === null ? stdout : undefined);
    });
  });
