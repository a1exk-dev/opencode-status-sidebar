import { describe, expect, test } from 'vitest';
import { processTree } from '../scripts/images/process-tree.ts';

// The output of `ps -A -o pid=,ppid=`.
const TABLE = `      1       0
      2       0
    100       1
    200     100
    201     100
    300     201
    400       1
`;

describe('processTree', () => {
  test('gives the process and all processes below it', () => {
    expect(processTree(TABLE, 100)).toEqual([100, 200, 201, 300]);
  });

  test('gives nothing for a process that ended', () => {
    expect(processTree(TABLE, 999)).toEqual([]);
  });

  // tmux gives no PID for a command that ended, and `Number` makes 0 from an empty text. Each process of the machine is below 0 or 1.
  test.each([0, 1, -1, Number.NaN])('gives nothing for the PID %s', (root) => {
    expect(processTree(TABLE, root)).toEqual([]);
  });
});
