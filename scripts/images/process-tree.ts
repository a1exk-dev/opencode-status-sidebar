// The process `root` and all processes below it, also the ones in a different process group.
// `table` is the output of `ps -A -o pid=,ppid=`.
// The caller kills these processes. The PID 0 names the process group of the caller, and each process of the machine is
// below 0 or 1. Thus the result is empty for these PIDs.
export function processTree(table: string, root: number): ReadonlyArray<number> {
  const processes = table
    .trim()
    .split('\n')
    .map((row) => {
      const [pid = 0, parent = 0] = row.trim().split(/\s+/).map(Number);
      return { pid, parent };
    });
  if (!(root > 1) || !processes.some(({ pid }) => pid === root)) {
    return [];
  }
  const found = [root];
  // The loop also reads the PIDs that it adds.
  for (const current of found) {
    for (const { pid, parent } of processes) {
      if (parent === current) {
        found.push(pid);
      }
    }
  }
  return found;
}
