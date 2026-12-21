// PROTOTYPE. Fake git states, and one live state.
import { execFile } from 'node:child_process';

export type Repo = {
  readonly branch: string;
  readonly detached?: boolean;
  // The name of the main checkout, when the folder is a linked worktree.
  readonly worktreeOf?: string;
  // Not given: the branch has no upstream.
  readonly ahead?: number;
  readonly behind?: number;
  readonly staged: number;
  readonly modified: number;
  readonly untracked: number;
  readonly stashes: number;
  readonly added: number;
  readonly removed: number;
};
export type Git = { readonly path: string; readonly repo?: Repo };

const CLEAN: Repo = { branch: 'main', ahead: 0, behind: 0, staged: 0, modified: 0, untracked: 0, stashes: 0, added: 0, removed: 0 };
const DIRTY: Repo = { ...CLEAN, ahead: 2, staged: 1, modified: 3, untracked: 2, stashes: 1, added: 24, removed: 1 };
const HOME = '~/Projects/opencode-status-sidebar';

export const STATES: ReadonlyArray<{ readonly name: string; readonly git: Git }> = [
  { name: 'changes', git: { path: HOME, repo: DIRTY } },
  { name: 'clean', git: { path: HOME, repo: CLEAN } },
  { name: 'worktree', git: { path: '~/Projects/opencode-status-sidebar/.worktrees/m5-header', repo: { ...DIRTY, branch: 'feature/m5-header', worktreeOf: 'opencode-status-sidebar' } } },
  { name: 'detached', git: { path: HOME, repo: { ...CLEAN, branch: '6f7fdf5', detached: true, ahead: undefined, behind: undefined, modified: 1, added: 3 } } },
  { name: 'no upstream', git: { path: HOME, repo: { ...DIRTY, branch: 'feature/header', ahead: undefined, behind: undefined, stashes: 0 } } },
  { name: 'long', git: { path: '~/Projects/clients/northwind-traders/services/billing-reconciliation-worker', repo: { ...DIRTY, branch: 'feature/1284-retry-the-reconciliation-job-after-a-timeout', ahead: 12, behind: 34, staged: 18, modified: 27, untracked: 41, stashes: 3, added: 1824, removed: 967 } } },
  { name: 'no repo', git: { path: '~/Downloads/notes' } },
];

const run = (cwd: string, args: ReadonlyArray<string>): Promise<string | undefined> =>
  new Promise((resolve) => {
    execFile('git', ['--no-optional-locks', ...args], { cwd }, (error, stdout) => resolve(error ? undefined : stdout));
  });

export async function readLive(cwd: string): Promise<Git> {
  const home = process.env['HOME'] ?? '';
  const path = home && cwd.startsWith(home) ? `~${cwd.slice(home.length)}` : cwd;
  const [status, numstat, dirs] = await Promise.all([
    run(cwd, ['status', '--porcelain=v2', '--branch', '--show-stash']),
    run(cwd, ['diff', '--numstat', 'HEAD']),
    run(cwd, ['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir']),
  ]);
  if (status === undefined) return { path };
  const repo = { ...CLEAN, branch: '', ahead: undefined, behind: undefined } as { -readonly [K in keyof Repo]: Repo[K] };
  let oid = '';
  for (const line of status.split('\n')) {
    const [kind, field = '', value = '', last = ''] = line.split(' ');
    if (field === 'branch.oid') oid = value;
    else if (field === 'branch.head') repo.branch = value;
    else if (field === 'branch.ab') {
      repo.ahead = Number(value.slice(1));
      repo.behind = Number(last.slice(1));
    } else if (kind === '#' && field === 'stash') repo.stashes = Number(value);
    else if (kind === '1' || kind === '2') {
      if (field[0] !== '.') repo.staged++;
      if (field[1] !== '.') repo.modified++;
    } else if (kind === 'u') repo.modified++;
    else if (kind === '?') repo.untracked++;
  }
  if (repo.branch === '(detached)') {
    repo.branch = oid.slice(0, 7);
    repo.detached = true;
  }
  for (const line of (numstat ?? '').split('\n')) {
    const [added, removed] = line.split('\t');
    repo.added += Number(added) || 0;
    repo.removed += Number(removed) || 0;
  }
  const [own, common] = (dirs ?? '').trim().split('\n');
  if (common && own !== common) repo.worktreeOf = common.replace(/\/\.git$/, '').split('/').pop();
  return { path, repo };
}
