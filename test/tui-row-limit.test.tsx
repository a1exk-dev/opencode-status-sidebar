import { describe, expect, test } from 'vitest';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { executed } from './mcp-calls.ts';
import { callsOf, ended } from './messages.ts';
import { endedSubagent, fixClock, NOW, shell, starts, subagent } from './open-agents.tsx';
import type { FakeHostInput } from './open-mcp.tsx';
import { APP, servers } from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';

const WIDTH = 37;
const NAMES = Array.from({ length: 10 }, (_name, index) => `item-${index}`);

type List = {
  readonly id: string;
  readonly title: Parameters<typeof onlyPlugin>[1];
  readonly input: FakeHostInput;
  // The row that opens the list with a click. A list with no such row shows at once.
  readonly opener?: number;
};

const byName = <Value,>(value: (name: string) => Value): Record<string, Value> =>
  Object.fromEntries(NAMES.map((name) => [name, value(name)]));

const session: FakeHostInput = { sessions: () => ({ ses_1: APP }) };

const SKILLS: List = {
  id: 'skills',
  title: 'Skills',
  input: { ...session, messages: () => ({ ses_1: callsOf(...NAMES) }) },
};

const SERVERS: List = {
  id: 'mcp',
  title: 'MCP',
  input: {
    ...session,
    messages: () => ({ ses_1: [executed('msg_1', ...NAMES.map((name) => `${name}.read`))] }),
    mcpServers: () => ({ [APP]: servers(...NAMES) }),
  },
};

const TOOLS: List = {
  id: 'mcp',
  title: 'MCP',
  input: {
    ...session,
    messages: () => ({ ses_1: [executed('msg_1', ...NAMES.map((name) => `github.${name}`))] }),
    mcpServers: () => ({ [APP]: servers('github') }),
  },
  opener: 2,
};

const runningTree = byName((name) => subagent(name, 'explore', 9));
const SUBAGENTS: List = {
  id: 'agents',
  title: 'Agents & shells',
  input: { tree: () => runningTree, statuses: () => byName(() => 'running') },
};

const SHELLS: List = {
  id: 'agents',
  title: 'Agents & shells',
  input: { jobs: () => NAMES.map((name) => shell(name, 9)) },
};

// Each subagent has a second row with the reason of its failure.
const endedTree = byName((name) => endedSubagent(name, 9, { outcome: 'failed' }));
const ENDED: List = {
  id: 'agents',
  title: 'Agents & shells',
  input: {
    tree: () => endedTree,
    messages: () => ({
      ...byName(() => [ended(NOW - 9000, 'failed', 'No credits')]),
      ses_1: [starts(...NAMES)],
    }),
  },
  opener: 4,
};

const LISTS: ReadonlyArray<readonly [string, List]> = [
  ['the used skills', SKILLS],
  ['the servers', SERVERS],
  ['the tools of an open server', TOOLS],
  ['the subagents', SUBAGENTS],
  ['the shells', SHELLS],
  ['the ended subagents', ENDED],
];

// Draws the rows of the Sidebar plugin and opens the list when it starts closed.
async function openList(
  { title, input, opener }: List,
  settings: FakeHostInput['settings'] = {},
): Promise<Screen & Pick<ReturnType<typeof fakeHost>, 'saveSettings'>> {
  const fake = fakeHost({ ...input, settings });
  const sidebar = await openSidebar(fake, fakeGit().git, { width: WIDTH });
  const screen = onlyPlugin(sidebar, title);
  await screen.frame();
  if (opener !== undefined) {
    await screen.click(8, opener);
  }
  return { ...screen, saveSettings: fake.saveSettings };
}

// The number of items on the screen and the text of the last row of the list.
async function shown(screen: Screen): Promise<readonly [number, string | undefined]> {
  const rows = await screen.frame();
  return [
    rows.filter((row) => row.includes('item-')).length,
    rows.find((row) => /↓ more|↑ less/u.test(row))?.trim(),
  ];
}

async function clickLast(screen: Screen, text: string): Promise<void> {
  const rows = await screen.frame();
  await screen.click(
    WIDTH - 2,
    rows.findIndex((row) => row.endsWith(text)),
  );
}

fixClock();

describe.each(LISTS)('the row limit of %s', (_name, list) => {
  test.each([
    [1, 1, '↓ more'],
    [8, 8, '↓ more'],
    ['all', 10, undefined],
  ])('with %o shows %i items', async (limit, count, last) => {
    const screen = await openList(list, { [`plugins.${list.id}.rowLimit`]: limit });
    expect(await shown(screen)).toEqual([count, last]);
    screen.destroy();
  });

  test('changes at once, and an open list stays open', async () => {
    const screen = await openList(list);
    expect(await shown(screen)).toEqual([4, '↓ more']);
    await screen.saveSettings({ [`plugins.${list.id}.rowLimit`]: 6 });
    expect(await shown(screen)).toEqual([6, '↓ more']);
    await clickLast(screen, '↓ more');
    expect(await shown(screen)).toEqual([10, '↑ less']);
    await screen.saveSettings({ [`plugins.${list.id}.rowLimit`]: 2 });
    expect(await shown(screen)).toEqual([10, '↑ less']);
    await clickLast(screen, '↑ less');
    expect(await shown(screen)).toEqual([2, '↓ more']);
    screen.destroy();
  });
});

test('a failed subagent with a reason counts as 1 item', async () => {
  const screen = await openList(ENDED, { 'plugins.agents.rowLimit': 3 });
  const rows = await screen.frame();
  expect(rows.filter((row) => row.includes('No credits'))).toHaveLength(3);
  expect(await shown(screen)).toEqual([3, '↓ more']);
  screen.destroy();
});

test('the row limit of a different Sidebar plugin changes nothing', async () => {
  const screen = await openList(SKILLS, { 'plugins.mcp.rowLimit': 1 });
  expect(await shown(screen)).toEqual([4, '↓ more']);
  screen.destroy();
});

test.each<[string, List]>([
  [
    'more available',
    {
      ...SKILLS,
      input: {
        ...session,
        skills: () => ({
          [APP]: NAMES.map((name) => ({ id: name, name, path: `${APP}/${name}/SKILL.md` })),
        }),
      },
      opener: 4,
    },
  ],
  ['not used', { ...SERVERS, input: { ...SERVERS.input, messages: () => ({}) }, opener: 4 }],
])('`%s` shows all items after a click', async (_text, list) => {
  const screen = await openList(list, { [`plugins.${list.id}.rowLimit`]: 1 });
  expect(await shown(screen)).toEqual([10, undefined]);
  screen.destroy();
});

test('an incorrect row limit in cli.json gives a warning toast, and 4 applies', async () => {
  const fake = fakeHost({ ...SKILLS.input, options: { plugins: { skills: { rowLimit: 21 } } } });
  const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: WIDTH }), 'Skills');
  expect(await shown(screen)).toEqual([4, '↓ more']);
  expect(fake.toasts).toMatchObject([
    {
      variant: 'warning',
      message:
        '"plugins.skills.rowLimit" must be a whole number from 1 to 20, or "all". The Plugin ignores this value in cli.json.',
    },
  ]);
  screen.destroy();
});
