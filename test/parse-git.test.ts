import { describe, expect, test } from 'vitest';
import { parseGit } from '../src/header/parse-git.ts';

const SHA = '2f46194eab3934256924212b9c26fc19d79a5fbe';
const BLOB = '8a1218a1024a212bb3db30becd860315f9f3ac52';
const OTHER = '6370f0cb2cee664dba3492c360bd452bba079c45';

// The lines have the form that git 2.56.1 writes.
const ON_MAIN = `# branch.oid ${SHA}\n# branch.head main\n`;
const TRACKING = `${ON_MAIN}# branch.upstream origin/main\n# branch.ab +2 -1\n`;

const NO_CHANGES = {
  branch: 'main',
  detached: false,
  staged: 0,
  modified: 0,
  untracked: 0,
  stashes: 0,
  added: 0,
  removed: 0,
};

describe('parseGit', () => {
  test('gives ahead and behind for a branch with an upstream', () => {
    expect(parseGit(TRACKING, '')).toEqual({ ...NO_CHANGES, upstream: { ahead: 2, behind: 1 } });
  });

  test('gives no ahead and no behind for a branch with no upstream', () => {
    expect(parseGit(ON_MAIN, '')).toEqual(NO_CHANGES);
  });

  test('gives the first 7 characters of the SHA for a detached HEAD', () => {
    const status = `# branch.oid ${SHA}\n# branch.head (detached)\n`;
    expect(parseGit(status, '')).toEqual({ ...NO_CHANGES, branch: '2f46194', detached: true });
  });

  test('gives 0 changed lines and the other values for a repo with no commit', () => {
    const status = `# branch.oid (initial)\n# branch.head main\n1 A. N... 000000 100644 100644 ${'0'.repeat(40)} ${BLOB} a\n`;
    expect(parseGit(status, undefined)).toEqual({ ...NO_CHANGES, staged: 1 });
  });

  test.each([
    [
      'a file with staged and unstaged changes in the two counts',
      `1 MM N... 100644 100644 100644 ${BLOB} ${OTHER} a`,
      { staged: 1, modified: 1 },
    ],
    [
      'an unstaged change as modified',
      `1 .M N... 100644 100644 100644 ${BLOB} ${BLOB} a`,
      { modified: 1 },
    ],
    [
      'a renamed file as staged',
      `2 R. N... 100644 100644 100644 ${BLOB} ${BLOB} R100 d e\tb`,
      { staged: 1 },
    ],
    [
      'a conflict as modified',
      `u UU N... 100644 100644 100644 100644 ${BLOB} ${OTHER} ${BLOB} c`,
      { modified: 1 },
    ],
    ['an untracked file', '? new file', { untracked: 1 }],
    ['the stashes', '# stash 3', { stashes: 3 }],
  ])('counts %s', (_case, line, counts) => {
    expect(parseGit(`${ON_MAIN}${line}\n`, '')).toEqual({ ...NO_CHANGES, ...counts });
  });

  test('gives the sum of the changed lines and counts a binary file as 0 lines', () => {
    const numstat = '2\t0\ta\n-\t-\tbin\n4\t3\tc\n0\t0\tb => d e\n';
    expect(parseGit(ON_MAIN, numstat)).toEqual({ ...NO_CHANGES, added: 6, removed: 3 });
  });
});
