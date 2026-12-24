import { parseVersion } from './version.ts';

// The head branch and the head repo of a pull request, and the repo of its base branch.
export interface PullRequestRefs {
  headRef: string;
  headRepo: string;
  repo: string;
}

const isAllowed = (headRef: string) =>
  parseVersion(headRef, 'release/') !== undefined || /^hotfix\/.+$/.test(headRef);

export function findSourceBranchError({
  headRef,
  headRepo,
  repo,
}: PullRequestRefs): string | undefined {
  if (headRepo !== repo) {
    return `A pull request into main must come from ${repo}, but it comes from ${headRepo}:${headRef}.`;
  }
  if (!isAllowed(headRef)) {
    return `A pull request into main must come from release/X.Y.Z or hotfix/<name>, but it comes from ${headRef}.`;
  }
  return undefined;
}
