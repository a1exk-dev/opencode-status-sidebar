// PROTOTYPE. Fake data, the same for each variant.
export type State = 'waiting' | 'progress' | 'done' | 'failed' | 'off';
export type Item = { readonly state: State; readonly name: string; readonly detail?: string };

const todo = (state: State, name: string): Item => ({ state, name });
export const TODO: ReadonlyArray<Item> = [
  todo('done', 'Read the sync command'),
  todo('done', 'Add the --dry-run flag'),
  todo('done', 'Print the planned writes'),
  todo('progress', 'Write the test for the dry run with 2 remotes'),
  todo('waiting', 'Update README.md'),
  todo('waiting', 'Add --dry-run to the help text'),
  todo('waiting', 'Check the Windows paths'),
  todo('waiting', 'Run the full test suite'),
  todo('waiting', 'Add a changelog line'),
  todo('waiting', 'Bump the minor version'),
  todo('waiting', 'Open the pull request'),
  todo('off', 'Port the flag to the old CLI'),
];
export const MCP: ReadonlyArray<Item> = [
  { state: 'done', name: 'context7', detail: 'connected' },
  { state: 'progress', name: 'playwright', detail: 'browser_click' },
  { state: 'failed', name: 'github-enterprise-internal', detail: 'connection refused' },
  { state: 'waiting', name: 'linear', detail: 'needs sign-in' },
  { state: 'off', name: 'sentry', detail: 'off' },
];
export const AGENTS: ReadonlyArray<Item> = [
  { state: 'progress', name: 'Find each caller of parseFlags', detail: 'explore · 1m 15s' },
  { state: 'progress', name: 'bun test --watch', detail: 'shell · 12m 03s' },
  { state: 'done', name: 'Review the diff', detail: 'review · 48s' },
  { state: 'failed', name: 'Build the docs', detail: 'shell · 3s' },
];
export const PERCENTS = [9, 47, 62, 84, 96];
export const count = (items: ReadonlyArray<Item>, state: State): number =>
  items.filter((item) => item.state === state).length;
