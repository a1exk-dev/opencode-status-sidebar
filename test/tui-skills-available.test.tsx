import { MouseButtons } from '@opentui/core/testing';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SessionMessage, Skill } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { callReply, skillCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

// The Nerd Font glyphs of the sources.
const USER = '\u{F0013}';
const PROJECT = '\u{F0256}';
const BUILT_IN = '\u{F01A7}';

const HOME = '/home/al';
const APP = '/home/al/app';
const WIDTH = 37;
const EMPTY = '  no skills used yet';

// Gives a row with a text at the right edge.
const wide = (start: string, end: string): string => start + end.padStart(WIDTH - start.length);
const row = (glyph: string, name: string, detail: string): string =>
  // The glyph is 2 units of a string and 1 column.
  `  ${glyph}  ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`;
const more = (count: number, sign: '+' | '−'): string => wide(`  ${count} more available`, sign);

const projectSkill = (id: string, description?: string): Skill => ({
  id,
  name: id,
  path: `${APP}/.opencode/skills/${id}/SKILL.md`,
  ...(description === undefined ? null : { description }),
});

// A session with 1 reply for each call. The calls start 1 s after each other.
const callsOf = (...ids: ReadonlyArray<string>): ReadonlyArray<SessionMessage> => [
  user(),
  ...ids.map((id, index) => callReply(`msg_${index}`, skillCall(id, { created: index * 1000 }))),
];

type Setup = {
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  readonly skills?: () => ReadonlyArray<Skill> | undefined;
  readonly sessionID?: () => string;
};

// Draws the Sidebar and gives the rows of `Skills`. Only the session `ses_1` has messages.
async function open({
  messages = () => [],
  skills = () => undefined,
  sessionID = () => 'ses_1',
}: Setup): Promise<Screen> {
  const fake = fakeHost({
    sessions: () => ({ ses_1: APP, ses_2: APP }),
    messages: () => ({ ses_1: messages() }),
    skills: () => ({ [APP]: skills() }),
  });
  const screen = await openSidebar(fake, fakeGit().git, { width: WIDTH, sessionID });
  return onlyPlugin(screen, 'Skills');
}

// Gives the rows below the title row and its blank row. `body[0]` is row 2 of the screen.
const body = async (screen: Screen): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).slice(2);

// The sources come from the folders of the process.
beforeEach(() => {
  vi.stubEnv('HOME', HOME);
  vi.stubEnv('OPENCODE_CONFIG_DIR', undefined);
  vi.stubEnv('XDG_CONFIG_HOME', undefined);
  vi.stubEnv('XDG_CACHE_HOME', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the available skills', () => {
  const SKILLS: ReadonlyArray<Skill> = [
    projectSkill('used'),
    { id: 'z', name: 'zip', path: 'skill://z/SKILL.md' },
    { id: 'a', name: 'Beta', path: `${HOME}/.claude/skills/a/SKILL.md` },
    ...['e5', 'e4', 'e3', 'alpha'].map((id) => projectSkill(id)),
  ];

  test('open from A to Z with no row limit on a left click, and close on the next one', async () => {
    const screen = await open({ messages: () => callsOf('used'), skills: () => SKILLS });
    const closed = [row(PROJECT, 'used', 'project'), '', more(6, '+')];
    expect(await body(screen)).toEqual(closed);
    const { muted } = theme.text;
    expect([screen.fg(4, 2), screen.fg(4, 36)]).toEqual([muted, muted]);
    await screen.click(5, 4, MouseButtons.RIGHT);
    expect(await body(screen)).toEqual(closed);
    await screen.click(5, 4);
    expect(await body(screen)).toEqual([
      row(PROJECT, 'used', 'project'),
      '',
      more(6, '−'),
      row(PROJECT, 'alpha', 'project'),
      row(USER, 'Beta', 'user'),
      row(PROJECT, 'e3', 'project'),
      row(PROJECT, 'e4', 'project'),
      row(PROJECT, 'e5', 'project'),
      row(BUILT_IN, 'zip', 'built-in'),
    ]);
    expect([2, 5, 36].map((column) => screen.fg(5, column))).toEqual([muted, muted, muted]);
    await screen.click(36, 4);
    expect(await body(screen)).toEqual(closed);
    screen.destroy();
  });

  test('show below the text of a session with no used skill', async () => {
    const screen = await open({ skills: () => [projectSkill('docs')] });
    expect(await body(screen)).toEqual([EMPTY, '', more(1, '+')]);
    screen.destroy();
  });

  test('show no row with no skill list and with no other skill, and show when the list changes', async () => {
    const [skills, setSkills] = createSignal<ReadonlyArray<Skill>>();
    const screen = await open({ messages: () => callsOf('docs'), skills });
    expect(await body(screen)).toHaveLength(1);
    setSkills([projectSkill('docs')]);
    expect(await body(screen)).toEqual([row(PROJECT, 'docs', 'project')]);
    setSkills([projectSkill('docs'), projectSkill('plan')]);
    expect(await body(screen)).toEqual([row(PROJECT, 'docs', 'project'), '', more(1, '+')]);
    screen.destroy();
  });

  test('stay open when the session starts to use one of them', async () => {
    const [messages, setMessages] = createSignal(callsOf());
    const screen = await open({
      messages,
      skills: () => ['docs', 'plan'].map((id) => projectSkill(id)),
    });
    await body(screen);
    await screen.click(5, 4);
    expect((await body(screen)).slice(2)).toEqual([
      more(2, '−'),
      row(PROJECT, 'docs', 'project'),
      row(PROJECT, 'plan', 'project'),
    ]);
    setMessages(callsOf('docs'));
    expect(await body(screen)).toEqual([
      row(PROJECT, 'docs', 'project'),
      '',
      more(1, '−'),
      row(PROJECT, 'plan', 'project'),
    ]);
    screen.destroy();
  });
});

describe('the description of a skill', () => {
  const LONG = 'Reads the changes of a branch and tells the problems in them.';
  // The rows of `LONG` start below the name.
  const LONG_ROWS = ['     Reads the changes of a branch', '     and tells the problems in them.'];
  const SKILLS: ReadonlyArray<Skill> = [
    projectSkill('review', LONG),
    projectSkill('docs', 'Writes the docs.'),
    projectSkill('plan', 'Writes a plan.\n'),
    projectSkill('bare'),
    projectSkill('blank', ' \n'),
  ];
  const [REVIEW, DOCS, PLAN, BARE, BLANK] = ['review', 'docs', 'plan', 'bare', 'blank'].map(
    (name) => row(PROJECT, name, 'project'),
  );

  test('shows below a used skill on a left click, and hides on the next one', async () => {
    const screen = await open({ messages: () => callsOf('docs', 'review'), skills: () => SKILLS });
    const closed = [REVIEW, DOCS, '', more(3, '+')];
    expect(await body(screen)).toEqual(closed);
    await screen.click(6, 2, MouseButtons.RIGHT);
    expect(await body(screen)).toEqual(closed);
    await screen.click(6, 2);
    expect(await body(screen)).toEqual([REVIEW, ...LONG_ROWS, DOCS, '', more(3, '+')]);
    expect(screen.fg(3, 5)).toEqual(theme.text.muted);
    await screen.click(6, 2);
    expect(await body(screen)).toEqual(closed);
    screen.destroy();
  });

  test('closes when a click opens the description of a different skill', async () => {
    const screen = await open({ messages: () => callsOf('docs', 'review'), skills: () => SKILLS });
    await body(screen);
    await screen.click(6, 5);
    await body(screen);
    // The available skills are bare, blank, and plan.
    await screen.click(6, 8);
    expect(await body(screen)).toEqual([
      REVIEW,
      DOCS,
      '',
      more(3, '−'),
      BARE,
      BLANK,
      PLAN,
      '     Writes a plan.',
    ]);
    await screen.click(6, 2);
    expect(await body(screen)).toEqual([
      REVIEW,
      ...LONG_ROWS,
      DOCS,
      '',
      more(3, '−'),
      BARE,
      BLANK,
      PLAN,
    ]);
    screen.destroy();
  });

  test('stays as it is after a click on a skill with no description', async () => {
    const screen = await open({
      messages: () => callsOf('removed', 'blank', 'bare', 'docs'),
      skills: () => SKILLS,
    });
    await body(screen);
    await screen.click(6, 2);
    const opened = await body(screen);
    expect(opened.slice(0, 3)).toEqual([DOCS, '     Writes the docs.', BARE]);
    // The skill `removed` is not in the skill list.
    for (const position of [4, 5, 6]) {
      await screen.click(6, position);
      expect(await body(screen)).toEqual(opened);
    }
    screen.destroy();
  });

  test('starts closed with the 2 lists after a change of the session tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const screen = await open({
      sessionID,
      messages: () => callsOf('docs'),
      skills: () => SKILLS,
    });
    const closed = [DOCS, '', more(4, '+')];
    expect(await body(screen)).toEqual(closed);
    await screen.click(6, 4);
    await body(screen);
    await screen.click(6, 2);
    expect(await body(screen)).toHaveLength(8);
    setSessionID('ses_2');
    expect(await body(screen)).toEqual([EMPTY, '', more(5, '+')]);
    setSessionID('ses_1');
    expect(await body(screen)).toEqual(closed);
    screen.destroy();
  });
});

// 2 fast clicks are a double click, which selects a word of a text. A click can also move a different row to its position.
describe('fast clicks in Skills', () => {
  const ids = ['s1', 's2', 's3', 's4', 's5'];

  test.each([
    ['a used skill', 6, 2],
    ['the source text', 34, 5],
    ['the last row of the used skills', 35, 6],
    ['the row of the available skills', 6, 8],
    ['an available skill', 6, 10],
    ['an available skill with no description', 6, 9],
  ])('select no text on %s', async (_case, x, y) => {
    const screen = await open({
      messages: () => callsOf(...ids),
      skills: () => [
        ...ids.map((id) => projectSkill(id, 'Writes the docs of the project for all readers.')),
        projectSkill('bare'),
        projectSkill('docs', 'Writes the docs.'),
      ],
    });
    await body(screen);
    if (y > 8) {
      await screen.click(6, 8);
      await body(screen);
    }
    for (const _click of [1, 2, 3, 4]) {
      await screen.click(x, y);
      await screen.frame();
      expect(screen.selected()).toBe('');
    }
    screen.destroy();
  });
});
