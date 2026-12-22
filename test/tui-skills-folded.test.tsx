import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SessionMessage, Skill } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { callReply, skillCall } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

// The Nerd Font glyphs of the sources and of the states.
const USER = '\u{F0013}';
const PROJECT = '\u{F0256}';
const BUILT_IN = '\u{F01A7}';
const MCP = '\u{F1425}';
const CONFIG = '\u{F08BB}';
const URL_SOURCE = '\u{F059F}';
const NO_SOURCE = '\u{F1A27}';
const FAILED = '\u{F0159}';
const STILL = '\u{F0AA3}';
const FIRST = '\u{F0A9E}';
const SECOND = '\u{F0A9F}';
const FRAME_MS = 100;

const HOME = '/home/al';
const APP = '/home/al/app';
const WIDTH = 37;

const TITLE = '▶\uFE0E Skills:';
// Gives the folded title row, with the items at the right edge. Each glyph has 1 column, and the title has 9 columns.
const folded = (items: string, width = WIDTH): string =>
  TITLE + ' '.repeat(width - 9 - Array.from(items).length) + items;

// The folder of the skills of each source.
const FOLDERS = {
  user: `${HOME}/.claude/skills/`,
  project: `${APP}/.opencode/skills/`,
  builtIn: 'skill://',
  linear: 'skill://linear:',
  docs: 'skill://docs:',
  config: '/srv/shared/',
  url: `${HOME}/.cache/opencode/skills/`,
  // The skill list does not have these skills.
  unknown: undefined,
} as const;
type Origin = keyof typeof FOLDERS;
type Status = 'running' | 'completed' | 'error';
type Used = readonly [origin: Origin, status?: Status];

const idOf = (origin: Origin, index: number): string => `${origin}-${index}`;

const messagesOf = (used: ReadonlyArray<Used>): ReadonlyArray<SessionMessage> =>
  used.map(([origin, status = 'completed'], index) =>
    callReply(`msg_${index}`, skillCall(idOf(origin, index), { status, created: index })),
  );

const skillsOf = (used: ReadonlyArray<Used>): ReadonlyArray<Skill> =>
  used.flatMap(([origin], index) => {
    const folder = FOLDERS[origin];
    const id = idOf(origin, index);
    return folder === undefined ? [] : [{ id, name: id, path: `${folder}${id}/SKILL.md` }];
  });

type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

type Setup = Pick<FakeHostInput, 'commands' | 'statuses'> & { readonly width?: number };

// Draws the Sidebar and folds `Skills`. Each used skill is a different skill.
async function openFolded(
  used: () => ReadonlyArray<Used>,
  { width = WIDTH, ...rest }: Setup = {},
): Promise<Screen> {
  const fake = fakeHost({
    ...rest,
    sessions: () => ({ ses_1: APP }),
    messages: () => ({ ses_1: messagesOf(used()) }),
    skills: () => ({ [APP]: skillsOf(used()) }),
  });
  const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width }), 'Skills');
  await screen.frame();
  await screen.click(0, 0);
  return screen;
}

// The folders of opencode come from the environment of the process.
beforeEach(() => {
  vi.stubEnv('HOME', HOME);
  vi.stubEnv('OPENCODE_CONFIG_DIR', undefined);
  vi.stubEnv('XDG_CONFIG_HOME', undefined);
  vi.stubEnv('XDG_CACHE_HOME', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the folded title row of Skills', () => {
  test('shows the icon and the count of each source in the muted color', async () => {
    const screen = await openFolded(() => [
      ['linear'],
      ['builtIn'],
      ['project'],
      ['project'],
      ['project'],
      ['project'],
      ['user'],
      ['user'],
    ]);
    expect(await screen.frame()).toEqual([
      folded(`${USER}  2  ${PROJECT}  4  ${BUILT_IN}  1  ${MCP}  1`),
    ]);
    const { muted } = theme.text;
    expect([15, 18, 21, 24, 27, 30, 33, 36].map((column) => screen.fg(0, column))).toEqual(
      Array.from({ length: 8 }, () => muted),
    );
    screen.destroy();
  });

  test('puts the loads in progress and the failed loads before the sources, with 1 count for all MCP servers', async () => {
    const screen = await openFolded(() => [
      ['linear'],
      ['docs'],
      ['project', 'error'],
      ['project', 'running'],
      ['user'],
    ]);
    expect(await screen.frame()).toEqual([
      folded(`${STILL}  1  ${FAILED}  1  ${USER}  1  ${MCP}  2`),
    ]);
    const { feedback, muted } = theme.text;
    expect([15, 21, 27, 33].map((column) => screen.fg(0, column))).toEqual([
      feedback.warning.base,
      feedback.error.base,
      muted,
      muted,
    ]);
    screen.destroy();
  });

  // The title and the space after it have 10 columns, so 27 columns are free. All sources need 40 columns with the full gaps.
  test('shows all sources in their sequence with shorter gaps when the counts do not fit', async () => {
    const screen = await openFolded(() => [
      ['unknown'],
      ['url'],
      ['config'],
      ['linear'],
      ['builtIn'],
      ['project'],
      ['user'],
    ]);
    expect(await screen.frame()).toEqual([
      folded(
        `${USER} 1 ${PROJECT} 1 ${BUILT_IN} 1 ${MCP} 1 ${CONFIG} 1 ${URL_SOURCE} 1 ${NO_SOURCE} 1`,
      ),
    ]);
    screen.destroy();
  });

  test('moves the mark while the session runs, and then stands still', async () => {
    const [status, setStatus] = createSignal<'idle' | 'running'>('running');
    const screen = await openFolded(() => [['project', 'running']], {
      statuses: () => ({ ses_1: status() }),
    });
    expect(await screen.frame()).toEqual([folded(`${FIRST}  1`)]);
    await screen.advance(FRAME_MS);
    expect(await screen.frame()).toEqual([folded(`${SECOND}  1`)]);
    setStatus('idle');
    expect(await screen.frame()).toEqual([folded(`${STILL}  1`)]);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    screen.destroy();
  });

  test('stands still in a running session when the animations are off', async () => {
    const screen = await openFolded(() => [['project', 'running']], {
      statuses: () => ({ ses_1: 'running' }),
      commands: () => [
        { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
      ],
    });
    expect(await screen.frame()).toEqual([folded(`${STILL}  1`)]);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    screen.destroy();
  });

  test('is empty at the right with no used skill', async () => {
    const screen = await openFolded(() => []);
    expect(await screen.frame()).toEqual([TITLE]);
    screen.destroy();
  });

  const EACH_SOURCE: ReadonlyArray<Used> = [
    ['user'],
    ['project'],
    ['builtIn'],
    ['linear'],
    ['config'],
    ['url'],
    ['unknown'],
  ];

  test('shows the total in place of the sources when the shorter gaps do not fit', async () => {
    const [used, setUsed] = createSignal(EACH_SOURCE);
    const screen = await openFolded(used, { width: WIDTH - 1 });
    expect(await screen.frame()).toEqual([folded(`${NO_SOURCE}  7`, WIDTH - 1)]);
    expect(screen.fg(0, 32)).toEqual(theme.text.muted);
    // With fewer sources, the counts fit again.
    setUsed([['user'], ['project']]);
    expect(await screen.frame()).toEqual([folded(`${USER}  1  ${PROJECT}  1`, WIDTH - 1)]);
    screen.destroy();
  });

  // The 3 items need 16 columns with the full gaps, and 11 columns with the shorter gaps.
  test.each([
    ['the full gaps', 26, `${STILL}  1  ${FAILED}  1  ${NO_SOURCE}  7`],
    ['the shorter gaps', 25, `${STILL} 1 ${FAILED} 1 ${NO_SOURCE} 7`],
  ])(
    'keeps the loads and the failed loads before the total with %s',
    async (_case, width, items) => {
      const used: ReadonlyArray<Used> = [['user', 'running'], ['user', 'error'], ...EACH_SOURCE];
      const screen = await openFolded(() => used, { width });
      expect(await screen.frame()).toEqual([folded(items, width)]);
      screen.destroy();
    },
  );
});
