// The branch, the counts, and the changed lines of a repo.
export type GitStatus = {
  // The name of the branch, or the short SHA of a detached HEAD.
  readonly branch: string;
  readonly detached: boolean;
  // Not given when the branch has no upstream.
  readonly upstream?: { readonly ahead: number; readonly behind: number };
  readonly staged: number;
  readonly modified: number;
  readonly untracked: number;
  readonly stashes: number;
  // The changed lines.
  readonly added: number;
  readonly removed: number;
};

const SHORT_SHA = 7;
const DETACHED = '(detached)';

// `status` is the output of `git status --porcelain=v2 --branch --show-stash`.
// `numstat` is the output of `git diff --numstat HEAD`. It is undefined in a repo with no commit, because the command
// fails there.
export function parseGit(status: string, numstat: string | undefined): GitStatus {
  let oid = '';
  let head = '';
  let upstream: GitStatus['upstream'];
  let staged = 0;
  let modified = 0;
  let untracked = 0;
  let stashes = 0;
  for (const line of status.split('\n')) {
    const [kind, field = '', value = '', last = ''] = line.split(' ');
    if (kind === '#') {
      if (field === 'branch.oid') {
        oid = value;
      } else if (field === 'branch.head') {
        head = value;
      } else if (field === 'branch.ab') {
        // For example `# branch.ab +2 -1`.
        upstream = { ahead: Number(value.slice(1)), behind: Number(last.slice(1)) };
      } else if (field === 'stash') {
        stashes = Number(value);
      }
    } else if (kind === '1' || kind === '2') {
      // The field holds the staged state and the unstaged state. A `.` means no change.
      staged += field.startsWith('.') ? 0 : 1;
      modified += field.endsWith('.') ? 0 : 1;
    } else if (kind === 'u') {
      modified += 1;
    } else if (kind === '?') {
      untracked += 1;
    }
  }
  const detached = head === DETACHED;
  return {
    branch: detached ? oid.slice(0, SHORT_SHA) : head,
    detached,
    ...(upstream === undefined ? null : { upstream }),
    staged,
    modified,
    untracked,
    stashes,
    ...changedLines(numstat ?? ''),
  };
}

function changedLines(numstat: string): Pick<GitStatus, 'added' | 'removed'> {
  let added = 0;
  let removed = 0;
  for (const line of numstat.split('\n')) {
    const [plus, minus] = line.split('\t');
    // git writes `-` for a binary file.
    added += Number(plus) || 0;
    removed += Number(minus) || 0;
  }
  return { added, removed };
}
