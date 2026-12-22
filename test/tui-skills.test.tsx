import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SessionMessage, Skill, ToolCall } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { callReply, skillCall, skillPrompt, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

// The Nerd Font glyphs of the sources.
const USER = '\u{F0013}';
const PROJECT = '\u{F0256}';
const BUILT_IN = '\u{F01A7}';
const MCP = '\u{F1425}';
const CONFIG = '\u{F08BB}';
const URL_SOURCE = '\u{F059F}';
const NO_SOURCE = '\u{F1A27}';

const HOME = '/home/al';
const APP = '/home/al/app';
const WIDTH = 37;

// Gives a row of `Skills`, with the detail at the right edge.
const row = (glyph: string, name: string, detail = ''): string =>
  `  ${glyph}  ${name.padEnd(WIDTH - 5 - detail.length)}${detail}`.trimEnd();
// Gives a row for each project skill.
const projectRows = (...names: ReadonlyArray<string>): ReadonlyArray<string> =>
  names.map((name) => row(PROJECT, name, 'project'));
const MORE = `${' '.repeat(31)}↓ more`;
const LESS = `${' '.repeat(31)}↑ less`;
const available = (count: number): string => `  ${`${count} more available`.padEnd(WIDTH - 3)}+`;
const title = (numbers: string): string => `▼ Skills:${numbers.padStart(WIDTH - 9)}`;

const skill = (id: string, path: string, name = id): Skill => ({ id, name, path });
const projectSkill = (id: string): Skill => skill(id, `${APP}/.opencode/skills/${id}/SKILL.md`);
const builtInSkill = (id: string): Skill => skill(id, `skill://${id}/SKILL.md`);

// A session with 1 reply for each call. The calls start 1 s after each other.
const callsOf = (...ids: ReadonlyArray<string>): ReadonlyArray<SessionMessage> => [
  user(),
  ...ids.map((id, index) => callReply(`msg_${index}`, skillCall(id, { created: index * 1000 }))),
];

type FakeHostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

type Setup = Pick<FakeHostInput, 'commands' | 'statuses' | 'syncSkills'> & {
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  // The skill list of the session folder.
  readonly skills?: () => ReadonlyArray<Skill> | undefined;
  // The first reverted message of the session.
  readonly revert?: () => string | undefined;
  // The session folder.
  readonly directory?: string;
};

// Draws the Sidebar and gives the rows of `Skills`.
async function open({
  messages = () => [],
  skills = () => undefined,
  revert = () => undefined,
  directory = APP,
  ...rest
}: Setup = {}): Promise<Screen> {
  const fake = fakeHost({
    ...rest,
    sessions: () => ({ ses_1: directory }),
    messages: () => ({ ses_1: messages() }),
    skills: () => ({ [directory]: skills() }),
    reverts: () => ({ ses_1: revert() }),
  });
  return onlyPlugin(await openSidebar(fake, fakeGit().git, { width: WIDTH }), 'Skills');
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

describe('the Sidebar plugin Skills', () => {
  // The example of the spec, with 8 used skills and 16 other skills.
  const PROJECT_SKILLS = ['commit', 'docs', 'report', 'plan', 'research', 'codebase-design'];
  const EXAMPLE: Setup = {
    messages: () =>
      callsOf(
        'commit',
        'docs',
        'report',
        'plan',
        'linear:triage',
        'research',
        'codebase-design',
        'code-review',
      ),
    skills: () => [
      skill('code-review', `${HOME}/.claude/skills/code-review/SKILL.md`),
      skill('linear:triage', 'skill://linear:triage/SKILL.md'),
      ...PROJECT_SKILLS.map(projectSkill),
      ...Array.from({ length: 16 }, (_, index) => builtInSkill(`other-${index}`)),
    ],
  };

  test('shows the used skills with the icon and the text of the source, the newest first', async () => {
    const screen = await open(EXAMPLE);
    expect(await screen.frame()).toEqual([
      title('8/24'),
      '',
      row(USER, 'code-review', 'user'),
      row(PROJECT, 'codebase-design', 'project'),
      row(PROJECT, 'research', 'project'),
      row(MCP, 'linear:triage', 'linear'),
      MORE,
      '',
      available(16),
    ]);
    const { base, muted } = theme.text;
    expect({
      numbers: screen.fg(0, 33),
      icon: screen.fg(2, 2),
      name: screen.fg(2, 5),
      source: screen.fg(2, 36),
      more: screen.fg(6, 36),
    }).toEqual({ numbers: muted, icon: muted, name: base, source: muted, more: muted });
    screen.destroy();
  });

  test.each<[string, SessionMessage]>([
    ['a call of the agent', callReply('msg_1', skillCall('docs', { name: 'Docs' }))],
    ['a skill in a prompt', skillPrompt('msg_1', 0, { id: 'docs', name: 'Docs' })],
    [
      'a message with the type skill',
      { id: 'msg_1', type: 'skill', time: { created: 0 }, skill: 'docs', name: 'Docs', text: '' },
    ],
  ])('shows a row for %s', async (_case, message) => {
    const screen = await open({ messages: () => [message], skills: () => [projectSkill('docs')] });
    expect(await screen.frame()).toEqual([title('1/1'), '', row(PROJECT, 'Docs', 'project')]);
    screen.destroy();
  });

  test('shows no row for a call that streams and for an incorrect ID', async () => {
    const call = { type: 'tool', name: 'skill', time: { created: 0 } } as const;
    const withInput = (input: Record<string, string | number>): typeof call & ToolCall => ({
      ...call,
      state: { status: 'completed', input, metadata: { name: 'Docs' } },
    });
    const screen = await open({
      messages: () => [
        callReply(
          'msg_1',
          { ...call, state: { status: 'streaming' } },
          withInput({}),
          withInput({ id: 7 }),
          withInput({ id: '' }),
          { ...withInput({ id: 'docs' }), name: 'read' },
        ),
        skillPrompt('msg_2', 0, { id: '', name: 'Docs' }),
      ],
      skills: () => [projectSkill('docs')],
    });
    expect(await screen.frame()).toEqual([
      title('0/1'),
      '',
      '  no skills used yet',
      '',
      available(1),
    ]);
    expect(screen.fg(2, 2)).toEqual(theme.text.muted);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Skills:']);
    screen.destroy();
  });

  test('keeps 1 row at its position after a second use', async () => {
    const [messages, setMessages] = createSignal(callsOf('plan', 'docs'));
    const screen = await open({
      messages,
      skills: () => ['plan', 'docs'].map(projectSkill),
    });
    const rows = [
      title('2/2'),
      '',
      row(PROJECT, 'docs', 'project'),
      row(PROJECT, 'plan', 'project'),
    ];
    expect(await screen.frame()).toEqual(rows);
    setMessages([
      ...callsOf('plan', 'docs'),
      callReply('msg_9', skillCall('plan', { created: 9000 })),
    ]);
    expect(await screen.frame()).toEqual(rows);
    screen.destroy();
  });

  // The position of a message does not always agree with the time of its calls.
  test('sorts the rows by the time of the first load', async () => {
    const screen = await open({
      messages: () => [
        callReply('msg_1', skillCall('late', { created: 3000 })),
        skillPrompt('msg_2', 2000, { id: 'mid', name: 'mid' }),
        callReply(
          'msg_3',
          skillCall('early', { created: 1000 }),
          skillCall('late', { created: 4000 }),
        ),
      ],
      skills: () => ['early', 'mid', 'late'].map(projectSkill),
    });
    expect((await screen.frame()).slice(2)).toEqual(
      ['late', 'mid', 'early'].map((name) => row(PROJECT, name, 'project')),
    );
    screen.destroy();
  });

  test('shows 1 row for an MCP skill that the calls name by its ID and by its address', async () => {
    const id = 'docs:refunds';
    const screen = await open({
      messages: () => [
        callReply(
          'msg_1',
          skillCall(id, { directory: `skill://${id}` }),
          skillCall('docs:skill://acme/refunds/SKILL.md', { name: id, directory: `skill://${id}` }),
        ),
      ],
      skills: () => [builtInSkill(id)],
    });
    expect(await screen.frame()).toEqual([title('1/1'), '', row(MCP, id, 'docs')]);
    screen.destroy();
  });

  // The forms of an address and of the ID for it come from `core/src/plugin/mcp-skill.ts` of opencode.
  test.each([
    ['the skill name', 'docs:skill://acme/refunds/SKILL.md', 'docs:refunds', []],
    ['a different scheme', 'docs:https://acme.dev/refunds/SKILL.md', 'docs:refunds', []],
    [
      'a server name with a separator',
      'uber/gateway:skill://acme/refunds/SKILL.md',
      'uber%2Fgateway:refunds',
      ['docs:refunds'],
    ],
    [
      'the last folder names, for 2 skills with the same name',
      'docs:skill://acme/billing/refunds/SKILL.md',
      'docs:billing.refunds',
      ['docs:support.refunds'],
    ],
    [
      'all folder names, for a skill that the server does not list',
      'docs:skill://acme/billing/refunds/SKILL.md',
      'docs:acme.billing.refunds',
      ['docs:refunds'],
    ],
    [
      'a hash of the address, for 1 path with 2 schemes',
      'docs:skill://acme/refunds/SKILL.md',
      'docs:acme.refunds.262b9528',
      ['docs:acme.refunds.00000000'],
    ],
  ])(
    'shows a call with an address in the row of the ID with %s',
    async (_case, address, id, others) => {
      const [status, setStatus] = createSignal<'running' | 'error'>('running');
      const screen = await open({
        messages: () => [callReply('msg_1', skillCall(address, { status: status() }))],
        skills: () => [id, ...others].map(builtInSkill),
      });
      const [heading, , first] = await screen.frame();
      expect(heading).toBe(title(`1/${1 + others.length}`));
      expect(first).toContain(id.slice(0, 18));
      setStatus('error');
      expect((await screen.frame())[2]).toMatch(/ failed$/);
      screen.destroy();
    },
  );

  test.each([
    ['running', [builtInSkill('docs:refunds')]],
    ['error', [builtInSkill('docs:refunds')]],
    // The user removed the server.
    ['error', []],
  ] as const)(
    'keeps 1 row for a loaded MCP skill when a second call has its address and is %s',
    async (status, skills) => {
      const id = 'docs:refunds';
      const screen = await open({
        messages: () => [
          callReply(
            'msg_1',
            skillCall(id, { directory: `skill://${id}` }),
            skillCall('docs:skill://acme/refunds/SKILL.md', { created: 1, status }),
          ),
        ],
        skills: () => skills,
      });
      const rows = await screen.frame();
      expect(rows[0]).toBe(title('1/1'));
      expect(rows).toHaveLength(3);
      expect(rows[2]).toContain(id);
      screen.destroy();
    },
  );

  test.each([
    'docs:skill://acme/refunds/SKILL.md',
    'docs:skill://acme/refunds',
    'docs:refunds/SKILL.md',
  ])('keeps the row of the failed call %s, which names no known skill', async (given) => {
    const screen = await open({
      messages: () => [callReply('msg_1', skillCall(given, { status: 'error' }))],
      skills: () => [builtInSkill('docs:other'), builtInSkill('acme:refunds')],
    });
    expect((await screen.frame())[0]).toBe(title('1/3'));
    screen.destroy();
  });

  test('shows the first 4 skills, and opens and closes the full list', async () => {
    const [messages, setMessages] = createSignal(callsOf('s1', 's2', 's3', 's4'));
    const screen = await open({
      messages,
      skills: () => ['s1', 's2', 's3', 's4', 's5'].map(projectSkill),
    });
    expect((await screen.frame()).slice(2)).toEqual([
      ...projectRows('s4', 's3', 's2', 's1'),
      '',
      available(1),
    ]);
    setMessages(callsOf('s1', 's2', 's3', 's4', 's5'));
    const closed = [...projectRows('s5', 's4', 's3', 's2'), MORE];
    expect((await screen.frame()).slice(2)).toEqual(closed);
    await screen.click(33, 6);
    expect((await screen.frame()).slice(2)).toEqual([
      ...projectRows('s5', 's4', 's3', 's2', 's1'),
      LESS,
    ]);
    await screen.click(33, 7);
    expect((await screen.frame()).slice(2)).toEqual(closed);
    screen.destroy();
  });

  test('hides the skills after a revert, and shows them again after the cancel', async () => {
    const [revert, setRevert] = createSignal<string>();
    const screen = await open({
      messages: () => callsOf('plan', 'docs'),
      skills: () => ['plan', 'docs'].map(projectSkill),
      revert,
    });
    const all = await screen.frame();
    expect(all[0]).toBe(title('2/2'));
    setRevert('msg_1');
    expect(await screen.frame()).toEqual([
      title('1/2'),
      '',
      row(PROJECT, 'plan', 'project'),
      '',
      available(1),
    ]);
    setRevert(undefined);
    expect(await screen.frame()).toEqual(all);
    screen.destroy();
  });

  test('shows the skills of the new session with a closed list after a change of the tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const ids = ['s1', 's2', 's3', 's4', 's5'];
    const fake = fakeHost({
      sessions: () => ({ ses_1: APP, ses_2: '/srv/site', ses_3: APP }),
      messages: () => ({ ses_1: callsOf(...ids), ses_2: callsOf(...ids, 'site') }),
      skills: () => ({
        [APP]: ids.map(projectSkill),
        '/srv/site': [skill('site', '/srv/site/.agents/skills/site/SKILL.md')],
      }),
    });
    const screen = onlyPlugin(
      await openSidebar(fake, fakeGit().git, { sessionID, width: WIDTH }),
      'Skills',
    );
    await screen.frame();
    await screen.click(33, 6);
    expect((await screen.frame()).at(-1)).toBe(LESS);
    setSessionID('ses_2');
    const other = await screen.frame();
    expect([other[0], other[2], other.at(-1)]).toEqual([
      title('6/6'),
      row(PROJECT, 'site', 'project'),
      MORE,
    ]);
    setSessionID('ses_3');
    expect(await screen.frame()).toEqual([
      title('0/5'),
      '',
      '  no skills used yet',
      '',
      available(5),
    ]);
    screen.destroy();
  });

  test.each(['replace', 'append'])(
    'shows expanded and directly after Todo with sidebarMode %o',
    async (sidebarMode) => {
      const fake = fakeHost({ options: { sidebarMode } });
      const screen = await openSidebar(fake, fakeGit().git, { width: WIDTH });
      expect((await screen.frame()).slice(15)).toEqual([
        '▼ Todo:',
        '',
        '  no tasks yet',
        '',
        '─'.repeat(WIDTH),
        title('0'),
        '',
        '  no skills used yet',
      ]);
      screen.destroy();
    },
  );
});

// Draws 1 used skill and gives its row.
const rowOf = async (setup: Setup): Promise<string | undefined> => {
  const screen = await open(setup);
  const rows = await screen.frame();
  screen.destroy();
  return rows[2];
};

// The text of a skill as opencode writes it. The body of a skill can have the same line.
const skillText = (directory: string): string =>
  [
    '<skill_content name="docs">',
    'Base directory for this skill: /wrong',
    '',
    `Base directory for this skill: ${directory}`,
    'Relative paths in this skill are relative to this base directory.',
    '</skill_content>',
  ].join('\n');

// Gives the row of a used skill with this path in the skill list.
const rowOfPath = async (path: string, directory = APP): Promise<string | undefined> =>
  await rowOf({ directory, messages: () => callsOf('docs'), skills: () => [skill('docs', path)] });

describe('the source of a skill', () => {
  test.each([
    ['skill://linear:docs/SKILL.md', MCP, 'linear'],
    ['skill://uber%2Fgateway:docs/SKILL.md', MCP, 'uber/gateway'],
    ['skill://a%5Cb%20c:docs/SKILL.md', MCP, String.raw`a\b%20c`],
    ['skill://docs/SKILL.md', BUILT_IN, 'built-in'],
    [`${HOME}/.cache/opencode/skills/1f2e/docs/SKILL.md`, URL_SOURCE, 'url'],
    [`${HOME}/.config/opencode/skill/docs/SKILL.md`, USER, 'user'],
    [`${HOME}/.config/opencode/skills/docs/SKILL.md`, USER, 'user'],
    [`${HOME}/.config/opencode/project/prj_1/skill/docs/SKILL.md`, USER, 'user'],
    [`${HOME}/.config/opencode/project/prj_1/skills/docs/SKILL.md`, USER, 'user'],
    [`${HOME}/.claude/skills/docs/SKILL.md`, USER, 'user'],
    [`${HOME}/.agents/skills/docs/SKILL.md`, USER, 'user'],
    [`${APP}/.opencode/skill/docs/SKILL.md`, PROJECT, 'project'],
    [`${APP}/.opencode/skills/docs/SKILL.md`, PROJECT, 'project'],
    [`${APP}/.claude/skills/docs/SKILL.md`, PROJECT, 'project'],
    [`${APP}/.agents/skills/docs/SKILL.md`, PROJECT, 'project'],
    // The session folder is below the home folder, so the home folder is also a parent folder.
    [`${HOME}/.opencode/skills/docs/SKILL.md`, PROJECT, 'project'],
    // Similar folder names.
    [`${HOME}/.config/opencode-old/skills/docs/SKILL.md`, CONFIG, 'config'],
    [`${HOME}/.cache/opencode/skills-old/docs/SKILL.md`, CONFIG, 'config'],
    [`${APP}-old/.opencode/skills/docs/SKILL.md`, CONFIG, 'config'],
    [`${APP}/.opencode/skills-old/docs/SKILL.md`, CONFIG, 'config'],
    [`${APP}/packages/ui/.opencode/skills/docs/SKILL.md`, CONFIG, 'config'],
    ['/srv/skills/docs/SKILL.md', CONFIG, 'config'],
  ])('of the path %s', async (path, glyph, text) => {
    expect(await rowOfPath(path)).toBe(row(glyph, 'docs', text));
  });

  test('comes from a parent folder of the session folder', async () => {
    expect(await rowOfPath('/srv/repo/.claude/skills/docs/SKILL.md', '/srv/repo/packages/ui')).toBe(
      row(PROJECT, 'docs', 'project'),
    );
  });

  test('compares the folders of a Windows path', async () => {
    vi.stubEnv('OPENCODE_CONFIG_DIR', String.raw`C:\Users\al\opencode`);
    expect(
      await rowOfPath(
        String.raw`C:\Users\al\opencode\skills\docs\SKILL.md`,
        String.raw`C:\work\app`,
      ),
    ).toBe(row(USER, 'docs', 'user'));
    expect(
      await rowOfPath(String.raw`C:\work\.agents\skills\docs\SKILL.md`, String.raw`C:\work\app`),
    ).toBe(row(PROJECT, 'docs', 'project'));
  });

  test('uses the config and the cache folder of the environment', async () => {
    vi.stubEnv('XDG_CONFIG_HOME', '/etc/al');
    vi.stubEnv('XDG_CACHE_HOME', '/var/al');
    expect(await rowOfPath('/etc/al/opencode/skills/docs/SKILL.md')).toBe(
      row(USER, 'docs', 'user'),
    );
    expect(await rowOfPath('/var/al/opencode/skills/1f/docs/SKILL.md')).toBe(
      row(URL_SOURCE, 'docs', 'url'),
    );
    vi.stubEnv('OPENCODE_CONFIG_DIR', '/opt/oc');
    expect(await rowOfPath('/opt/oc/skills/docs/SKILL.md')).toBe(row(USER, 'docs', 'user'));
    expect(await rowOfPath('/etc/al/opencode/skills/docs/SKILL.md')).toBe(
      row(CONFIG, 'docs', 'config'),
    );
  });

  test.each<[string, SessionMessage]>([
    [
      'the folder of the call',
      callReply('msg_1', skillCall('docs', { directory: `${APP}/.opencode/skills/docs` })),
    ],
    [
      'the text of the prompt',
      skillPrompt('msg_1', 0, {
        id: 'docs',
        name: 'docs',
        text: skillText(`${APP}/.claude/skills/docs`),
      }),
    ],
    [
      'the text of the message with the type skill',
      {
        id: 'msg_1',
        type: 'skill',
        time: { created: 0 },
        skill: 'docs',
        name: 'docs',
        text: skillText(`${APP}/.agents/skills/docs`),
      },
    ],
  ])('comes from %s when the skill is not in the skill list', async (_case, message) => {
    expect(await rowOf({ messages: () => [message], skills: () => [] })).toBe(
      row(PROJECT, 'docs', 'project'),
    );
  });

  test('is unknown with no path, and the row has no text at the right', async () => {
    const screen = await open({ messages: () => callsOf('docs') });
    expect(await screen.frame()).toEqual([title('1'), '', row(NO_SOURCE, 'docs')]);
    expect(screen.fg(2, 2)).toEqual(theme.text.muted);
    screen.destroy();
  });
});

const docsAndGone = (): ReadonlyArray<SessionMessage> => callsOf('docs', 'gone');

describe('the skill list of opencode', () => {
  test('counts a used skill that is not in the list in the 2 numbers', async () => {
    const screen = await open({
      messages: docsAndGone,
      skills: () => ['docs', 'plan', 'tdd'].map(projectSkill),
    });
    expect((await screen.frame())[0]).toBe(title('2/4'));
    screen.destroy();
  });

  test('arrives late and changes, with 1 request', async () => {
    const [skills, setSkills] = createSignal<ReadonlyArray<Skill>>();
    const syncSkills = vi.fn(() => Promise.resolve());
    const screen = await open({ messages: docsAndGone, skills, syncSkills });
    expect(await screen.frame()).toEqual([
      title('2'),
      '',
      row(NO_SOURCE, 'gone'),
      row(NO_SOURCE, 'docs'),
    ]);
    setSkills([projectSkill('docs'), projectSkill('plan')]);
    expect(await screen.frame()).toEqual([
      title('2/3'),
      '',
      row(NO_SOURCE, 'gone'),
      row(PROJECT, 'docs', 'project'),
      '',
      available(1),
    ]);
    setSkills([skill('docs', `${HOME}/.agents/skills/docs/SKILL.md`)]);
    expect(await screen.frame()).toEqual([
      title('2/2'),
      '',
      row(NO_SOURCE, 'gone'),
      row(USER, 'docs', 'user'),
    ]);
    expect(syncSkills.mock.calls).toEqual([[{ directory: APP, workspaceID: undefined }]]);
    screen.destroy();
  });

  test('sends no request when opencode has the list', async () => {
    const syncSkills = vi.fn(() => Promise.resolve());
    const screen = await open({ messages: docsAndGone, skills: () => [], syncSkills });
    await screen.frame();
    expect(syncSkills).not.toHaveBeenCalled();
    screen.destroy();
  });

  test('shows only the number of the used skills after a failed request', async () => {
    const syncSkills = vi.fn(() => Promise.reject(new Error('The server does not answer.')));
    const screen = await open({ messages: docsAndGone, syncSkills });
    await screen.frame();
    expect((await screen.frame())[0]).toBe(title('2'));
    expect(syncSkills).toHaveBeenCalledTimes(1);
    screen.destroy();
  });
});

const namedSkill = (): ReadonlyArray<Skill> => [
  skill('docs', `${APP}/.opencode/skills/docs/SKILL.md`, 'Docs'),
];

describe('the state of a skill', () => {
  const FAILED = '\u{F0159}';
  const STILL = '\u{F0AA3}';
  const FRAME_MS = 100;
  const FIRST = '\u{F0A9E}';
  const SECOND = '\u{F0A9F}';
  type Status = 'running' | 'completed' | 'error';

  const loads = (...statuses: ReadonlyArray<Status>): ReadonlyArray<SessionMessage> =>
    statuses.map((status, index) =>
      callReply(`msg_${index}`, skillCall('docs', { status, created: index, name: 'Docs' })),
    );

  const running = row(STILL, 'Docs', 'project');
  const used = row(PROJECT, 'Docs', 'project');
  const failed = row(FAILED, 'Docs', 'failed');

  test.each<[string, ReadonlyArray<Status>, string]>([
    ['a load in progress', ['running'], running],
    ['a good load', ['completed'], used],
    ['a failed load', ['error'], failed],
    ['a good load, then a load in progress', ['completed', 'running'], running],
    ['a load in progress, then a good load', ['running', 'completed'], running],
    ['a failed load, then a load in progress', ['error', 'running'], running],
    ['a load in progress, then a failed load', ['running', 'error'], running],
    ['a good load, then a failed load', ['completed', 'error'], used],
    ['a failed load, then a good load', ['error', 'completed'], used],
  ])('is correct for %s', async (_case, statuses, expected) => {
    const screen = await open({ messages: () => loads(...statuses), skills: namedSkill });
    expect(await screen.frame()).toEqual([title('1/1'), '', expected]);
    screen.destroy();
  });

  test('shows a failed load in the error color, and a load in progress in the warning color', async () => {
    const [status, setStatus] = createSignal<Status>('error');
    const screen = await open({ messages: () => loads(status()), skills: namedSkill });
    await screen.frame();
    const { base, muted, feedback } = theme.text;
    const colors = (): ReadonlyArray<unknown> => [2, 5, 36].map((column) => screen.fg(2, column));
    expect(colors()).toEqual([feedback.error.base, base, feedback.error.base]);
    setStatus('running');
    await screen.frame();
    expect(colors()).toEqual([feedback.warning.base, base, muted]);
    screen.destroy();
  });

  test('shows the ID and the unknown source for a load in progress before the list arrives', async () => {
    const screen = await open({ messages: () => loads('running') });
    expect((await screen.frame())[2]).toBe(row(STILL, 'docs'));
    screen.destroy();
  });

  test('moves the mark while the session runs, and then stands still', async () => {
    const [status, setStatus] = createSignal<'idle' | 'running'>('running');
    const screen = await open({
      messages: () => loads('running'),
      skills: namedSkill,
      statuses: () => ({ ses_1: status() }),
    });
    const mark = async (): Promise<string | undefined> =>
      (await screen.frame())[2]?.trim().split(' ')[0];
    expect(await mark()).toBe(FIRST);
    await screen.advance(FRAME_MS);
    expect(await mark()).toBe(SECOND);
    setStatus('idle');
    expect(await mark()).toBe(STILL);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    screen.destroy();
  });

  test('stands still in a running session when the animations are off', async () => {
    const screen = await open({
      messages: () => loads('running'),
      skills: namedSkill,
      statuses: () => ({ ses_1: 'running' }),
      commands: () => [
        { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
      ],
    });
    expect((await screen.frame())[2]).toBe(running);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    screen.destroy();
  });
});
