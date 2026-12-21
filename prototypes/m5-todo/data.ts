// PROTOTYPE. Fake todo lists. `undefined` means that the session has no todowrite call.
export type Status = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type Todo = { readonly status: Status; readonly content: string };
export type List = { readonly items: ReadonlyArray<Todo> | undefined; readonly toolOff?: boolean };

const PLAN = [
  'Read the sync command', 'Add the --dry-run flag', 'Print the planned writes', 'Write the test for the dry run with 2 remotes',
  'Update README.md', 'Add --dry-run to the help text', 'Check the Windows paths', 'Run the full test suite',
  'Add a changelog line', 'Bump the minor version', 'Open the pull request', 'Port the flag to the old CLI',
];
const LONG = [...PLAN, ...PLAN.map((name) => `${name} (server)`)];
// The first `done` items are completed, and the next `active` items are in progress.
const at = (names: ReadonlyArray<string>, done: number, active = 1, cancelled: ReadonlyArray<number> = []): ReadonlyArray<Todo> =>
  names.map((content, index) => ({
    content,
    status: cancelled.includes(index) ? 'cancelled' : index < done ? 'completed' : index < done + active ? 'in_progress' : 'pending',
  }));

const LISTS: ReadonlyArray<{ readonly name: string; readonly list: (now: number) => List }> = [
  { name: '12 items', list: () => ({ items: at(PLAN, 3, 1, [11]) }) },
  { name: 'live, in a loop', list: (now) => ({ items: at(PLAN, Math.floor(now / 2000) % 13, 1, [11]) }) },
  { name: '4 items', list: () => ({ items: at(PLAN.slice(0, 4), 1) }) },
  { name: '24 items, 13 done', list: () => ({ items: at(LONG, 13, 1, [5, 11]) }) },
  { name: '40 items, 21 done', list: () => ({ items: at([...LONG, ...PLAN, ...PLAN.slice(0, 4)], 21, 1, [5]) }) },
  { name: '2 in progress', list: () => ({ items: at(PLAN, 4, 2) }) },
  { name: 'none in progress', list: () => ({ items: at(PLAN, 4, 0) }) },
  { name: 'long names', list: () => ({ items: at(PLAN.slice(0, 5).map((name) => `${name} and compare the result with the output of the old command line tool`), 2) }) },
  { name: 'all done', list: () => ({ items: at(PLAN, 12, 0, [11]) }) },
  { name: 'cleared list', list: () => ({ items: [] }) },
  { name: 'no list yet', list: () => ({ items: undefined }) },
  { name: 'todowrite is off', list: () => ({ items: undefined, toolOff: true }) },
];
export const NAMES = LISTS.map((item) => item.name);
export const list = (index: number, now: number): List => LISTS[index]!.list(now);
