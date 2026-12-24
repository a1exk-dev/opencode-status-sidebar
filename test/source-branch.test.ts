import { describe, expect, test } from 'vitest';
import { findSourceBranchError } from '../scripts/source-branch.ts';

const repo = 'a1exk-dev/opencode-status-sidebar';

describe('findSourceBranchError', () => {
  test.each(['release/1.2.3', 'release/0.1.0', 'release/10.20.30', 'hotfix/crash-on-start'])(
    'passes %s from this repo',
    (headRef) => {
      expect(findSourceBranchError({ headRef, headRepo: repo, repo })).toBeUndefined();
    },
  );

  test.each([
    'feature/sidebar',
    'bugfix/fold',
    'develop',
    'release/1.2',
    'release/1.2.3-rc.1',
    'release/01.2.3',
    'hotfix/',
  ])('fails %s from this repo and names the branch', (headRef) => {
    expect(findSourceBranchError({ headRef, headRepo: repo, repo })).toContain(headRef);
  });

  test('fails release/1.2.3 from a fork and names the fork', () => {
    expect(
      findSourceBranchError({
        headRef: 'release/1.2.3',
        headRepo: 'someone/opencode-status-sidebar',
        repo,
      }),
    ).toContain('someone/opencode-status-sidebar');
  });
});
