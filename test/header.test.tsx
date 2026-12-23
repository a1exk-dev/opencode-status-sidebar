import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { GitState } from '../src/header/git-state.ts';
import { Sidebar } from '../src/sidebar/sidebar.tsx';
import type { StubPlugin } from './draw-sidebar.tsx';
import { body, fromStub, Pass } from './draw-sidebar.tsx';
import type { Frame } from './render.ts';
import { drawColors, theme } from './render.ts';

const BRANCH = '\uE725';
const WORKTREE = '\u{F0645}';
const COUNTS = '\uE702';
const LINES = '\uE728';

const { base, muted, faint, feedback } = theme.text;
const accent = theme.hue.accent[500];

const CLEAN: GitState = {
  branch: 'main',
  detached: false,
  worktree: false,
  upstream: { ahead: 0, behind: 0 },
  staged: 0,
  modified: 0,
  untracked: 0,
  stashes: 0,
  added: 0,
  removed: 0,
};
const DIRTY: GitState = {
  ...CLEAN,
  upstream: { ahead: 2, behind: 0 },
  staged: 1,
  modified: 3,
  untracked: 2,
  stashes: 1,
  added: 24,
  removed: 1,
};

type HeaderInput = {
  readonly path?: string;
  readonly git?: () => GitState | undefined;
  readonly plugins?: ReadonlyArray<StubPlugin>;
  readonly width?: number;
  readonly change?: () => void;
};

// Draws the Sidebar with a path and a git state.
async function drawHeader({
  path = '~/code',
  git = () => undefined,
  plugins = [],
  width = 30,
  change,
}: HeaderInput): Promise<Frame> {
  const { rows, fg } = await drawColors(
    (): JSX.Element => (
      <Sidebar
        path={path}
        git={git()}
        plugins={plugins.map(fromStub)}
        folded={() => false}
        onToggle={() => undefined}
        theme={theme}
        animations={() => true}
        provider={Pass}
      />
    ),
    { width, height: 14 },
    change,
  );
  return { rows: rows.join('\n').trimEnd().split('\n'), fg };
}

// The rows below the path, without the rule and its blank rows.
async function gitRows(git: GitState, width?: number): Promise<Array<string>> {
  const { rows } = await drawHeader({ git: () => git, width });
  return rows.slice(2, -2);
}

// The rows of the path.
async function pathRows(path: string, width: number): Promise<Array<string>> {
  return (await drawHeader({ path, width })).rows.slice(0, -2);
}

describe('the Header', () => {
  test('draws the path, the branch, the counts, the changed lines, and the rule', async () => {
    const { rows } = await drawHeader({
      path: '~/Projects/opencode-status-sidebar/.worktrees/m5-header',
      git: () => ({ ...DIRTY, branch: 'feature/m5-header', worktree: true }),
      width: 37,
    });
    expect(rows).toEqual([
      '~/Projects/opencode-status-sidebar/',
      '.worktrees/m5-header',
      '',
      `${WORKTREE} feature/m5-header`,
      `${COUNTS} ↑2  ↓0  +1  !3  ?2  ≡1`,
      `${LINES} +24 -1 lines changed`,
      '',
      '═════════════════════════════════════',
    ]);
  });

  test('draws each part in its color', async () => {
    const { fg } = await drawHeader({ git: () => DIRTY });
    const colors = (row: number, columns: ReadonlyArray<number>): ReadonlyArray<unknown> =>
      columns.map((column) => fg(row, column));
    expect(colors(0, [0])).toEqual([base]);
    expect(colors(2, [0, 2])).toEqual([muted, base]);
    expect(colors(3, [0, 2, 6, 10, 14, 18, 22])).toEqual([
      muted,
      base,
      base,
      feedback.success.base,
      feedback.warning.base,
      muted,
      accent,
    ]);
    expect(colors(4, [0, 2, 6, 9])).toEqual([
      muted,
      feedback.success.base,
      feedback.error.base,
      muted,
    ]);
    expect(colors(6, [0, 29])).toEqual([faint, faint]);
  });

  test('is above the first Sidebar plugin, with a blank row between them', async () => {
    const { rows } = await drawHeader({
      plugins: [{ id: 'todo', title: 'Todo', render: body('task row') }],
    });
    expect(rows).toEqual(['~/code', '', '═'.repeat(30), '', '▼ Todo:', '', '  task row']);
  });

  test.each([20, 42])('draws the rule across a Sidebar of %i columns', async (width) => {
    expect((await drawHeader({ width })).rows).toEqual(['~/code', '', '═'.repeat(width)]);
  });

  test('draws the git rows when the git state arrives', async () => {
    const [git, setGit] = createSignal<GitState>();
    const { rows } = await drawHeader({ git, change: () => setGit(CLEAN) });
    expect(rows.slice(0, 4)).toEqual(['~/code', '', `${BRANCH} main`, `${COUNTS} ↑0  ↓0`]);
  });
});

describe('the git rows', () => {
  test('show only the branch for a clean repo with no upstream and no stashes', async () => {
    expect(await gitRows({ ...CLEAN, upstream: undefined })).toEqual([`${BRANCH} main`]);
  });

  test('show no ahead and no behind with no upstream', async () => {
    expect(await gitRows({ ...CLEAN, upstream: undefined, stashes: 2 })).toEqual([
      `${BRANCH} main`,
      `${COUNTS} ≡2`,
    ]);
  });

  test('show the short SHA and the word detached at the right for a detached HEAD', async () => {
    const { rows, fg } = await drawHeader({
      git: () => ({ ...CLEAN, upstream: undefined, branch: '6f7fdf5', detached: true }),
    });
    expect(rows[2]).toBe(`${BRANCH} 6f7fdf5             detached`);
    expect([fg(2, 2), fg(2, 22)]).toEqual([base, feedback.warning.base]);
  });

  test('show the changed lines when lines are only removed', async () => {
    expect(await gitRows({ ...CLEAN, removed: 4 })).toContain(`${LINES} +0 -4 lines changed`);
  });

  // The counts of DIRTY have 22 columns. The icon and its space have 2 columns.
  test.each([
    ['2 spaces between the counts when they fit', 24, `${COUNTS} ↑2  ↓0  +1  !3  ?2  ≡1`],
    ['1 space between the counts when they do not fit', 23, `${COUNTS} ↑2 ↓0 +1 !3 ?2 ≡1`],
  ])('show %s', async (_case, width, row) => {
    expect((await gitRows(DIRTY, width))[1]).toBe(row);
  });
});

describe('a long path', () => {
  test.each([
    ['fits 1 row', '~/clients/southwest', ['~/clients/southwest']],
    ['fits exactly 1 row', '~/clients/connectors', ['~/clients/connectors']],
    ['breaks after a slash', '~/clients/southwest/billing', ['~/clients/southwest/', 'billing']],
    [
      'breaks after the last slash that fits',
      '~/clients/north/billing-worker',
      ['~/clients/north/', 'billing-worker'],
    ],
    [
      'breaks a folder name that does not fit 1 row at the last column',
      '~/a-folder-with-a-very-long-name',
      ['~/a-folder-with-a-ve', 'ry-long-name'],
    ],
    [
      'loses its start when it does not fit 2 rows',
      '~/clients/southwest-traders/services/billing-worker',
      ['…t-traders/services/', 'billing-worker'],
    ],
    [
      'loses its start before a folder name that does not fit 1 row',
      '~/clients/services/a-folder-with-a-very-long-name',
      ['…services/a-folder-w', 'ith-a-very-long-name'],
    ],
    [
      'breaks after a slash when the last folder fills the row and the folder before it does not fit 1 row',
      '~/a-folder-with-a-very-long-name/connectors-registry',
      ['…h-a-very-long-name/', 'connectors-registry'],
    ],
    [
      'keeps each wide character complete',
      '~/日本語日本語日本語日本語',
      ['~/日本語日本語日本語', '日本語'],
    ],
    [
      'loses its start before a complete wide character',
      '~/日本語日本語日本語x/日本語日本語日',
      ['…本語日本語日本語x/', '日本語日本語日'],
    ],
  ])('%s', async (_case, path, rows) => {
    expect(await pathRows(path, 20)).toEqual(rows);
  });
});

describe('a long branch name', () => {
  // The name has 18 columns next to the icon.
  test.each([
    ['fits 1 row', 'feature/m5-headers', [`${BRANCH} feature/m5-headers`]],
    [
      'breaks at the last column, and the second row starts below the name',
      'feature/1284-retry-the-job',
      [`${BRANCH} feature/1284-retry`, '  -the-job'],
    ],
    [
      'loses its end when it does not fit 2 rows',
      'feature/1284-retry-the-job-after-a-timeout',
      [`${BRANCH} feature/1284-retry`, '  -the-job-after-a-…'],
    ],
    [
      'keeps each wide character complete',
      'fix/日本語日本語日本語日本語日本語日本語',
      [`${BRANCH} fix/日本語日本語日`, '  本語日本語日本語…'],
    ],
  ])('%s', async (_case, branch, rows) => {
    expect(await gitRows({ ...CLEAN, upstream: undefined, branch }, 20)).toEqual(rows);
  });
});
