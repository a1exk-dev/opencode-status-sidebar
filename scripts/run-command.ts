import { execFile } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { killTree } from './kill-tree.ts';

export interface CommandOptions {
  readonly timeoutMs: number;
  readonly cwd?: string;
  readonly env?: Readonly<NodeJS.ProcessEnv>;
}

const running = new Set<ChildProcess>();

function stop(child: ChildProcess): void {
  if (child.pid !== undefined) {
    killTree(child.pid);
  }
  // Without `ps`, `killTree` finds no process.
  child.kill('SIGKILL');
}

// Ends each command that runs now, and the processes below it. It is synchronous, so that a signal handler can call it.
export function stopCommands(): void {
  for (const child of running) {
    stop(child);
  }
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
      { cwd, env, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        clearTimeout(timer);
        running.delete(child);
        if (error === null) {
          resolve(stdout);
        } else {
          const cause = [error.message, stdout, stderr].map((text) => text.trim());
          reject(new Error(`${step}: ${[...new Set(cause)].filter(Boolean).join('\n')}`));
        }
      },
    );
    running.add(child);
    // The option `timeout` of `execFile` is no hard limit: it sends only SIGTERM, and only to the command.
    const timer = setTimeout(() => {
      reject(new Error(`${step}: ${command} gave no result in ${timeoutMs / 1000} seconds.`));
      stop(child);
      // A process that lost its parent is not below the command, but it can hold the output open.
      child.stdout?.destroy();
      child.stderr?.destroy();
    }, timeoutMs);
  });
}
