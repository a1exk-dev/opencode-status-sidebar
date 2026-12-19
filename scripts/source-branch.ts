export interface SourceBranch {
  headRef: string;
  headRepo: string;
  repo: string;
}

// release/X.Y.Z with no leading zeros and no pre-release part, or hotfix/<name>.
const ALLOWED = /^(release\/(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)|hotfix\/.+)$/;

export function findSourceBranchError({
  headRef,
  headRepo,
  repo,
}: SourceBranch): string | undefined {
  if (headRepo !== repo) {
    return `A pull request into main must come from ${repo}, but it comes from ${headRepo}:${headRef}.`;
  }
  if (!ALLOWED.test(headRef)) {
    return `A pull request into main must come from release/X.Y.Z or hotfix/<name>, but it comes from ${headRef}.`;
  }
  return undefined;
}
