import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import type { RawOptions } from '../src/settings/options.ts';
import { fakeGit } from './fake-git.ts';
import type { SessionFields } from './fake-host.ts';
import { fakeHost } from './fake-host.ts';
import { BUILTIN_IDS } from './open-settings.ts';
import { openSidebar } from './open-sidebar.tsx';

const MCP = 'plugins.mcp.startState';
const TITLE_ROW = 4;
// `ses_a1` is a subagent of `ses_a`, and `ses_a2` is a subagent of `ses_a1`.
const TREE: Readonly<Record<string, SessionFields>> = {
  ses_a: { time: {} },
  ses_a1: { time: {}, parentID: 'ses_a' },
  ses_a2: { time: {}, parentID: 'ses_a1' },
  ses_b: { time: {} },
};

type Opened = {
  // Shows the session and tells if `MCP` is folded or expanded.
  readonly state: (sessionID: string) => Promise<'folded' | 'expanded'>;
  // Clicks on the title row of `MCP` in the session.
  readonly click: (sessionID: string) => Promise<void>;
  // Changes the sessions that opencode has.
  readonly setTree: (tree: typeof TREE) => void;
  readonly save: (changes: RawOptions) => Promise<void>;
  readonly restart: () => Promise<void>;
  readonly close: () => void;
};

// Draws the Sidebar with only `MCP`.
async function open(startState?: string, options: RawOptions = {}): Promise<Opened> {
  const [sessionID, setSessionID] = createSignal('ses_a');
  const [tree, setTree] = createSignal(TREE);
  const others = BUILTIN_IDS.filter((id) => id !== 'mcp');
  const fake = fakeHost({
    options,
    settings: {
      ...Object.fromEntries(others.map((id) => [`plugins.${id}.enabled`, false])),
      ...(startState === undefined ? null : { [MCP]: startState }),
    },
    sessions: () => ({}),
    tree,
    route: () => ({ type: 'session', sessionID: sessionID() }),
  });
  const draw = async (): ReturnType<typeof openSidebar> =>
    await openSidebar(fake, fakeGit().git, { sessionID });
  let screen = await draw();
  const state = async (id: string): Promise<'folded' | 'expanded'> => {
    setSessionID(id);
    const row = (await screen.frame())[TITLE_ROW];
    expect(row).toContain('MCP:');
    return row?.startsWith('▶') === true ? 'folded' : 'expanded';
  };
  const close = (): void => {
    screen.release();
    screen.destroy();
  };
  return {
    state,
    click: async (id) => {
      await state(id);
      await screen.click(2, TITLE_ROW);
    },
    setTree,
    save: fake.saveSettings,
    restart: async () => {
      close();
      // `openSidebar` draws the first claim.
      fake.claims.length = 0;
      screen = await draw();
    },
    close,
  };
}

test('last shares one saved fold state between all sessions, also after a restart', async () => {
  const { state, click, restart, close } = await open();
  expect(await state('ses_a')).toBe('expanded');
  await click('ses_a');
  expect(await state('ses_a')).toBe('folded');
  expect(await state('ses_b')).toBe('folded');
  await restart();
  expect(await state('ses_b')).toBe('folded');
  close();
});

test.each([
  ['folded', 'expanded'],
  ['expanded', 'folded'],
])('%s starts each session family, and a click stays only for its family', async (start, other) => {
  const { state, click, restart, close } = await open(start);
  expect(await state('ses_a')).toBe(start);
  await click('ses_a');
  expect(await state('ses_a')).toBe(other);
  expect(await state('ses_a2')).toBe(other);
  expect(await state('ses_b')).toBe(start);
  expect(await state('ses_a')).toBe(other);
  await click('ses_a1');
  expect(await state('ses_a')).toBe(start);
  await click('ses_a');
  await restart();
  expect(await state('ses_a')).toBe(start);
  close();
});

test('a click in a subagent stays when opencode loads the main session later and drops the subagent', async () => {
  const { state, click, setTree, close } = await open('folded');
  const { ses_a1: subagent, ses_b: other } = TREE;
  if (subagent === undefined || other === undefined) {
    throw new Error('The tree has no such session.');
  }
  setTree({ ses_a1: subagent, ses_b: other });
  await click('ses_a1');
  expect(await state('ses_a1')).toBe('expanded');
  setTree(TREE);
  expect(await state('ses_a')).toBe('expanded');
  await click('ses_a2');
  expect(await state('ses_a')).toBe('folded');
  await click('ses_a2');
  setTree({ ses_a: { time: {} }, ses_b: other });
  expect(await state('ses_a')).toBe('expanded');
  expect(await state('ses_b')).toBe('folded');
  close();
});

test('a change to folded or expanded applies in all sessions and removes the clicks', async () => {
  const { state, click, save, close } = await open('folded');
  await click('ses_a');
  await save({ [MCP]: 'expanded' });
  expect(await state('ses_a')).toBe('expanded');
  expect(await state('ses_b')).toBe('expanded');
  await click('ses_b');
  await save({ [MCP]: 'folded' });
  expect(await state('ses_a')).toBe('folded');
  expect(await state('ses_b')).toBe('folded');
  close();
});

test('a change removes the clicks also while the Sidebar plugin is off', async () => {
  const { state, click, save, close } = await open('folded');
  await click('ses_a');
  await save({ 'plugins.mcp.enabled': false });
  await save({ 'plugins.mcp.enabled': undefined });
  expect(await state('ses_a')).toBe('expanded');
  await save({ 'plugins.mcp.enabled': false, [MCP]: 'expanded' });
  await save({ [MCP]: 'folded' });
  await save({ 'plugins.mcp.enabled': undefined });
  expect(await state('ses_a')).toBe('folded');
  close();
});

test('a change back to last shows the saved fold state again', async () => {
  const { state, click, save, close } = await open();
  await click('ses_a');
  await save({ [MCP]: 'folded' });
  await click('ses_a');
  expect(await state('ses_a')).toBe('expanded');
  // A reset deletes the saved setting.
  await save({ [MCP]: undefined });
  expect(await state('ses_a')).toBe('folded');
  expect(await state('ses_b')).toBe('folded');
  await save({ [MCP]: 'folded' });
  expect(await state('ses_a')).toBe('folded');
  close();
});

test('a change of the saved value that gives the same start state keeps the clicks', async () => {
  const { state, click, save, close } = await open('open', {
    plugins: { mcp: { startState: 'folded' } },
  });
  await click('ses_a');
  await save({ [MCP]: undefined });
  expect(await state('ses_a')).toBe('expanded');
  close();
});
