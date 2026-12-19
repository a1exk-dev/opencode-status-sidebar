export type MergeDecision = 'auto-merge' | 'conflict' | 'wait';

// `gh pr view --json mergeable` gives MERGEABLE, CONFLICTING, or UNKNOWN.
// UNKNOWN means that GitHub did not compute the value yet.
export function mergeDecision(mergeable: string): MergeDecision {
  if (mergeable === 'MERGEABLE') {
    return 'auto-merge';
  }
  return mergeable === 'CONFLICTING' ? 'conflict' : 'wait';
}

// GitHub cuts an annotation at a raw newline, so the lines use %0A.
export function conflictError(pr: number): string {
  return [
    `::error::The back-merge pull request #${pr} from main into develop has a conflict. Fix it:`,
    '1. Run git fetch, then make bugfix/back-merge from origin/develop.',
    '2. Run git merge origin/main and fix the conflict.',
    '3. Open a pull request into develop. Run gh pr merge <number> --disable-auto.',
    '4. When the checks pass, run gh pr merge <number> --merge. A squash merge loses the history of main.',
    `5. Close the pull request #${pr}.`,
  ].join('%0A');
}
