import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { revertWith } from './fake-host.ts';
import { FAILED, FIRST, SECOND, SHELLS, STILL, SUBAGENTS } from './glyphs.ts';
import { callReply, subagentCall } from './messages.ts';
import type { Tree } from './open-agents.tsx';
import { endedSubagent, NOW, openAgents, shell, subagent, WIDTH } from './open-agents.tsx';
import { theme } from './render.ts';

// Gives the folded title row, with the items at the right edge. Each glyph has 1 column, and the title has 17 columns.
const folded = (items = ''): string =>
  `▶\uFE0E Agents & shells:${' '.repeat(WIDTH - 18 - Array.from(items).length)}${items}`.trimEnd();

// The message of a session that started the subagents.
const starts = (...ids: ReadonlyArray<string>): SessionMessage =>
  callReply(`msg_${ids.join('_')}`, ...ids.map((id) => subagentCall(id)));

type Setup = NonNullable<Parameters<typeof openAgents>[0]>;

// Draws the Sidebar and folds `Agents & shells`.
async function openFolded(setup: Setup): ReturnType<typeof openAgents> {
  const screen = await openAgents(setup);
  await screen.frame();
  await screen.click(3, 0);
  return screen;
}

// 4 running subagents. `ses_b` and `ses_c` are nested.
const RUNNING: Tree = {
  ses_a: subagent('Map', 'explore', 80),
  ses_b: subagent('Read', 'explore', 30, { parentID: 'ses_a' }),
  ses_c: subagent('Find', 'general', 15, { parentID: 'ses_b' }),
  ses_d: subagent('Review', 'general', 50),
};
const FAILURE: Tree = { ses_e: endedSubagent('Check', 20, { outcome: 'failed' }) };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

test('shows the example of the spec in the narrow form with its colors', async () => {
  const screen = await openFolded({
    tree: () => ({ ...RUNNING, ...FAILURE }),
    running: () => Object.keys(RUNNING),
    messages: () => ({ ses_1: [starts('ses_e')] }),
    // The second shell is a shell of a nested subagent.
    jobs: () => [shell('bun test', 90), shell('bun run typecheck', 18, 'ses_b')],
  });
  expect(await screen.frame()).toEqual([folded(`${FIRST} ${SUBAGENTS} 4 ${SHELLS} 2 ${FAILED} 1`)]);
  const { muted, feedback } = theme.text;
  expect([24, 26, 28, 30, 32, 34, 36].map((column) => screen.fg(0, column))).toEqual([
    feedback.warning.base,
    muted,
    muted,
    muted,
    muted,
    feedback.error.base,
    feedback.error.base,
  ]);
  screen.destroy();
});

// The title and the space after it have 19 columns, so the items have 18 columns.
test.each<readonly [string, Setup, string]>([
  ['only subagents', { tree: () => RUNNING }, `${FIRST}  ${SUBAGENTS}  4`],
  ['only shells', { jobs: () => [shell('bun test', 90)] }, `${FIRST}  ${SHELLS}  1`],
  [
    'subagents and shells',
    { tree: () => RUNNING, jobs: () => [shell('bun test', 90)] },
    `${FIRST}  ${SUBAGENTS}  4  ${SHELLS}  1`,
  ],
  [
    'only failed subagents',
    {
      tree: () => FAILURE,
      running: () => [],
      messages: () => ({ ses_1: [starts('ses_e')] }),
    },
    `${FAILED}  1`,
  ],
  [
    'only a subagent that completed its work',
    {
      tree: () => ({ ses_f: endedSubagent('Compare', 10) }),
      running: () => [],
      messages: () => ({ ses_1: [starts('ses_f')] }),
    },
    '',
  ],
  ['no work', {}, ''],
])('shows only the items with a count, with the full gaps, for %s', async (_case, setup, items) => {
  const screen = await openFolded(setup);
  expect(await screen.frame()).toEqual([folded(items)]);
  screen.destroy();
});

test('changes when the work ends, and hides the failures of the reverted messages', async () => {
  const [running, setRunning] = createSignal<ReadonlyArray<string>>(['ses_a']);
  const [revert, setRevert] = createSignal<string>();
  const [jobs, setJobs] = createSignal([shell('bun test', 90)]);
  const second = starts('ses_e');
  const screen = await openFolded({
    tree: () => ({
      ses_a: subagent('Map', 'explore', 80),
      ses_g: endedSubagent('Old', 60, { outcome: 'failed' }),
      ...FAILURE,
    }),
    running,
    jobs,
    messages: () => ({ ses_1: [starts('ses_a', 'ses_g'), second] }),
    reverts: () => ({ ses_1: revert() }),
  });
  const stageRevert = revertWith(screen, setRevert);
  const work = `${FIRST} ${SUBAGENTS} 1 ${SHELLS} 1`;
  expect(await screen.frame()).toEqual([folded(`${work} ${FAILED} 2`)]);
  stageRevert(second.id);
  expect(await screen.frame()).toEqual([folded(`${work} ${FAILED} 1`)]);
  stageRevert(undefined);
  expect(await screen.frame()).toEqual([folded(`${work} ${FAILED} 2`)]);
  setRunning([]);
  setJobs([]);
  expect(await screen.frame()).toEqual([folded(`${FAILED}  2`)]);
  // No mark moves.
  expect(await screen.advance(500)).toBe(0);
  screen.destroy();
});

test('moves the mark while the main session is idle, with no timer for the elapsed time', async () => {
  const [jobs, setJobs] = createSignal<ReadonlyArray<ReturnType<typeof shell>>>([]);
  const screen = await openFolded({ jobs });
  await screen.frame();
  const idle = vi.getTimerCount();
  setJobs([shell('bun test', 90)]);
  expect(await screen.frame()).toEqual([folded(`${FIRST}  ${SHELLS}  1`)]);
  expect(vi.getTimerCount()).toBe(idle);
  await screen.advance(100);
  expect(await screen.frame()).toEqual([folded(`${SECOND}  ${SHELLS}  1`)]);
  screen.destroy();
});

test('has a mark that stands still when the animations are off', async () => {
  const screen = await openFolded({
    tree: () => RUNNING,
    commands: () => [
      { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
    ],
  });
  expect(await screen.frame()).toEqual([folded(`${STILL}  ${SUBAGENTS}  4`)]);
  expect(await screen.advance(500)).toBe(0);
  screen.destroy();
});
