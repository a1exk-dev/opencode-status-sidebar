import { execFileSync } from 'node:child_process';
import { processTree } from './process-tree.ts';

function readTable(): string {
  try {
    return execFileSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' });
  } catch {
    // Some containers have no `ps`.
    return '';
  }
}

function kill(pid: number): void {
  try {
    process.kill(pid, 'SIGKILL');
  } catch {
    // The process ended after the script read the list.
  }
}

// Ends a process and all processes below it. It is synchronous, so that a signal handler can call it.
export function killTree(root: number): void {
  for (const pid of processTree(readTable(), root)) {
    kill(pid);
  }
}
