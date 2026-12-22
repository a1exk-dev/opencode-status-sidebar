// cspell:ignore codemode
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { FakeJob } from './fake-host.ts';
import { FIRST, SECOND } from './glyphs.ts';
import { user } from './messages.ts';
import type { Tree } from './open-agents.tsx';
import {
  groupRow,
  LESS,
  MORE,
  NOTHING,
  NOW,
  openAgents,
  shell,
  shellGroupRow,
  subagent,
  title,
  workRow,
} from './open-agents.tsx';
import { theme } from './render.ts';

// Shells of the main session with the commands, from the oldest to the newest. The oldest one runs for 50 seconds.
const named = (...commands: ReadonlyArray<string>): ReadonlyArray<FakeJob> =>
  commands.map((command, index) => shell(command, 50 - index));

// The commands in the rows below the group row. The last row is `↓ more` or `↑ less` when the list has one.
const commandsIn = (frame: ReadonlyArray<string>): ReadonlyArray<string> =>
  frame.slice(3).map((row) => row.replace(/^ *\S+ +(\S+) +\d+s$/, '$1'));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the background shells', () => {
  test('shows the example of the spec below the subagents, with the oldest shell first', async () => {
    const screen = await openAgents({
      tree: () => ({ ses_a: subagent('Map the auth flow', 'explore', 84) }),
      // The host gives the jobs in no sequence of time.
      jobs: () => [shell('bun run typecheck', 18, 'ses_a'), shell('bun test --watch', 312)],
    });
    expect(await screen.frame()).toEqual([
      title('3 running'),
      '',
      groupRow(1),
      `  ${FIRST}  Map the auth fl… explore  1m 24s`,
      '',
      shellGroupRow(2),
      `  ${FIRST}  bun test --watch          5m 12s`,
      `  ${FIRST}  bun run typecheck  @explore  18s`,
    ]);
    const { base, muted, feedback } = theme.text;
    const colors = (row: number, ...columns: ReadonlyArray<number>): ReadonlyArray<unknown> =>
      columns.map((column) => screen.fg(row, column));
    expect(colors(5, 2, 5, 36)).toEqual([muted, muted, muted]);
    expect(colors(6, 2, 5, 36)).toEqual([feedback.warning.base, base, muted]);
    expect(colors(7, 2, 5, 24, 36)).toEqual([feedback.warning.base, base, muted, muted]);
    screen.destroy();
  });

  test('shows 1 shell with no subagent, and no blank row', async () => {
    const screen = await openAgents({ jobs: () => [shell('npm test', 4)] });
    expect(await screen.frame()).toEqual([
      title('1 running'),
      '',
      shellGroupRow(1),
      workRow('npm test', '4s'),
    ]);
    screen.destroy();
  });

  test('shows `@` and the agent type of a nested subagent, also after that subagent ended', async () => {
    const screen = await openAgents({
      tree: () => ({
        ses_a: subagent('First', 'explore', 50),
        ses_b: subagent('Second', 'security-reviewer', 40, { parentID: 'ses_a' }),
        ses_c: subagent('Third', 'ten-column', 30, { parentID: 'ses_b' }),
      }),
      running: () => [],
      jobs: () => [shell('one', 9, 'ses_b'), shell('two', 8, 'ses_c')],
    });
    expect((await screen.frame()).slice(2)).toEqual([
      shellGroupRow(2),
      workRow('one', '@security-…  9s'),
      workRow('two', '@ten-column  8s'),
    ]);
    screen.destroy();
  });

  test('shows only the time while opencode does not have the session of the owner', async () => {
    const [loaded, setLoaded] = createSignal(false);
    const screen = await openAgents({
      tree: () => ({
        ses_a: {
          parentID: 'ses_1',
          time: {},
          ...(loaded() && { agent: 'explore' }),
        },
      }),
      running: () => [],
      jobs: () => [shell('npm test', 9, 'ses_a')],
    });
    expect((await screen.frame())[3]).toBe(workRow('npm test', '9s'));
    setLoaded(true);
    expect((await screen.frame())[3]).toBe(workRow('npm test', '@explore  9s'));
    screen.destroy();
  });

  test('asks 1 time for the session of an owner that opencode does not have', async () => {
    const [tree, setTree] = createSignal<Tree>({});
    const [jobs, setJobs] = createSignal([shell('one', 9, 'ses_a'), shell('two', 8, 'ses_a')]);
    const asked: Array<string> = [];
    const all = {
      ses_a: subagent('Map', 'explore', 50, { parentID: 'ses_b' }),
      ses_b: subagent('Script', 'general', 60),
    };
    const screen = await openAgents({
      tree,
      running: () => [],
      jobs,
      syncSession: async (id) => {
        asked.push(id);
        await Promise.resolve();
        setTree(all);
      },
    });
    await screen.frame();
    expect((await screen.frame())[3]).toBe(workRow('one', '@explore  9s'));
    setJobs([shell('one', 9, 'ses_a')]);
    await screen.frame();
    expect(asked).toEqual(['ses_a']);
    screen.destroy();
  });

  test('shows no row for a job of a different kind', async () => {
    const screen = await openAgents({
      jobs: () => [
        {
          kind: 'subagent',
          sessionID: 'ses_1',
          childSessionID: 'ses_a',
          agent: 'General',
          description: 'Review the API',
        },
        ...(['codemode', 'image', 'video'] as const).map((kind) => ({ kind, sessionID: 'ses_1' })),
      ],
    });
    expect(await screen.frame()).toEqual(NOTHING);
    screen.destroy();
  });

  test('shows a shell only while opencode has its job', async () => {
    // opencode gives a foreground shell and a `!command` no job. A foreground shell gets one when it moves to the background.
    const [jobs, setJobs] = createSignal<ReadonlyArray<FakeJob>>([]);
    const screen = await openAgents({ jobs, running: () => ['ses_1'] });
    expect(await screen.frame()).toEqual(NOTHING);
    setJobs(named('one', 'two'));
    expect(commandsIn(await screen.frame())).toEqual(['one', 'two']);
    setJobs(named('one'));
    expect(await screen.frame()).toEqual([
      title('1 running'),
      '',
      shellGroupRow(1),
      workRow('one', '50s'),
    ]);
    setJobs([]);
    expect(await screen.frame()).toEqual(NOTHING);
    screen.destroy();
  });

  test('shows a line break in a command as a space, and cuts a long command', async () => {
    const screen = await openAgents({
      jobs: () => [shell('cd app\nnpm test', 9), shell('bun run typecheck --watch --all', 8)],
    });
    expect((await screen.frame()).slice(3)).toEqual([
      workRow('cd app npm test', '9s'),
      `  ${FIRST}  bun run typecheck --watch --… 8s`,
    ]);
    screen.destroy();
  });

  test('shows a shell while a revert is active', async () => {
    const screen = await openAgents({
      jobs: () => named('one'),
      messages: () => ({ ses_1: [user('msg_1')] }),
      reverts: () => ({ ses_1: 'msg_1' }),
    });
    expect((await screen.frame())[3]).toBe(workRow('one', '50s'));
    screen.destroy();
  });

  test('moves the mark while the main session is idle', async () => {
    const screen = await openAgents({ jobs: () => named('one') });
    await screen.frame();
    await screen.advance(100);
    expect((await screen.frame())[3]).toBe(workRow('one', '50s', SECOND));
    screen.destroy();
  });

  test('changes the time each second, with a timer only while a shell is on the screen', async () => {
    const [jobs, setJobs] = createSignal<ReadonlyArray<FakeJob>>([]);
    const screen = await openAgents({ jobs });
    await screen.frame();
    const idle = vi.getTimerCount();
    setJobs([shell('npm test', 59)]);
    expect((await screen.frame())[3]).toBe(workRow('npm test', '59s'));
    expect(vi.getTimerCount()).toBe(idle + 1);
    vi.advanceTimersByTime(1000);
    expect((await screen.frame())[3]).toBe(workRow('npm test', '1m 00s'));
    setJobs([]);
    await screen.frame();
    expect(vi.getTimerCount()).toBe(idle);
    screen.destroy();
  });

  test('shows the subagents when opencode has no job list', async () => {
    const screen = await openAgents({
      tree: () => ({ ses_a: subagent('Map the auth flow', 'explore', 84) }),
      jobs: 'absent',
    });
    expect(await screen.frame()).toEqual([
      title('1 running'),
      '',
      groupRow(1),
      `  ${FIRST}  Map the auth fl… explore  1m 24s`,
    ]);
    screen.destroy();
  });
});

describe('the list of the background shells', () => {
  test('shows 4 shells with no `↓ more`', async () => {
    const screen = await openAgents({ jobs: () => named('one', 'two', 'three', 'four') });
    expect(commandsIn(await screen.frame())).toEqual(['one', 'two', 'three', 'four']);
    screen.destroy();
  });

  test('has its own limit, and a click opens and closes only this list', async () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    const screen = await openAgents({
      tree: () =>
        Object.fromEntries(names.map((name) => [`ses_${name}`, subagent(name, 'explore', 60)])),
      jobs: () => named('one', 'two', 'three', 'four', 'five'),
    });
    const closed = await screen.frame();
    expect(closed[0]).toBe(title('10 running'));
    expect(closed.slice(7, 10)).toEqual([MORE, '', shellGroupRow(5)]);
    expect(commandsIn(closed.slice(7))).toEqual(['one', 'two', 'three', 'four', MORE]);
    await screen.click(33, 14);
    const open = await screen.frame();
    expect(open.slice(0, 10)).toEqual(closed.slice(0, 10));
    expect(commandsIn(open.slice(7))).toEqual(['one', 'two', 'three', 'four', 'five', LESS]);
    await screen.click(33, 15);
    expect(await screen.frame()).toEqual(closed);
    screen.destroy();
  });

  test('shows the shells of the new session after a change of the session tab, with a closed list', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const other = ['six', 'seven', 'eight', 'nine', 'ten'];
    const screen = await openAgents({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/app' }),
      jobs: () => [
        ...named('one', 'two', 'three', 'four', 'five'),
        ...other.map((command, index) => shell(command, 50 - index, 'ses_2')),
      ],
      sessionID,
    });
    await screen.frame();
    await screen.click(33, 7);
    expect((await screen.frame()).at(-1)).toBe(LESS);
    setSessionID('ses_2');
    expect(commandsIn(await screen.frame())).toEqual(['six', 'seven', 'eight', 'nine', MORE]);
    screen.destroy();
  });
});
