import { execFile } from 'node:child_process';

export interface CommandOptions {
  readonly timeoutMs: number;
  readonly cwd?: string;
  readonly env?: Readonly<NodeJS.ProcessEnv>;
}

// Gives the output of a command. The error names the step, and the cause from the command.
export function runCommand(
  step: string,
  [command, ...args]: readonly [string, ...ReadonlyArray<string>],
  { timeoutMs, cwd, env }: CommandOptions,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      { cwd, env, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        // A command can end with exit code 0 after the signal of the time limit. Then `error` is null.
        if (child.killed) {
          reject(new Error(`${step}: ${command} gave no result in ${timeoutMs / 1000} seconds.`));
        } else if (error === null) {
          resolve(stdout);
        } else {
          const cause = [error.message, stdout, stderr].map((text) => text.trim());
          reject(new Error(`${step}: ${[...new Set(cause)].filter(Boolean).join('\n')}`));
        }
      },
    );
  });
}
