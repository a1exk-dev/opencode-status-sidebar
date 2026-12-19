import { describe, expect, test } from 'vitest';
import { conflictError, mergeDecision, parseMergeable } from '../scripts/back-merge.ts';

describe('mergeDecision', () => {
  test('waits while GitHub computes the mergeability', () => {
    expect(mergeDecision('UNKNOWN')).toBe('wait');
  });

  test('reports a conflict for a conflicting pull request', () => {
    expect(mergeDecision('CONFLICTING')).toBe('conflict');
  });

  test('turns on auto-merge for a mergeable pull request', () => {
    expect(mergeDecision('MERGEABLE')).toBe('auto-merge');
  });
});

describe('parseMergeable', () => {
  test.each(['MERGEABLE', 'CONFLICTING', 'UNKNOWN'] as const)('keeps %s from gh', (value) => {
    expect(parseMergeable(value)).toBe(value);
  });

  test('gives UNKNOWN for a value that gh does not document', () => {
    expect(parseMergeable('')).toBe('UNKNOWN');
  });
});

describe('conflictError', () => {
  test('gives the fix steps in one annotation line', () => {
    const error = conflictError(42);
    expect(error).not.toContain('\n');
    expect(error.split('%0A')).toEqual([
      '::error::The back-merge pull request #42 from main into develop has a conflict. Fix it:',
      '1. Run git fetch, then make bugfix/back-merge from origin/develop.',
      '2. Run git merge origin/main and fix the conflict.',
      '3. Open a pull request into develop. Run gh pr merge <number> --disable-auto.',
      '4. When the checks pass, run gh pr merge <number> --merge. A squash merge loses the history of main.',
      '5. Close the pull request #42.',
    ]);
  });
});
