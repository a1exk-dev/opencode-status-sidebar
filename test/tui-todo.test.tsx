import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import type { TodoItem } from './messages.ts';
import { callReply, todoCall, user } from './messages.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

// The Nerd Font marks of the shared parts. The mark of the work in progress stands still in an idle session.
const DONE = '\u{F0133}';
const WAITING = '\u{F0130}';
const OFF = '\u{F0377}';
const STILL = '\u{F0AA3}';

// Gives `count` items of one status.
const items = (count: number, status: string): Array<TodoItem> =>
  Array.from({ length: count }, (_, index) => ({ content: `${status} ${index + 1}`, status }));

// The example of the spec.
const EXAMPLE: ReadonlyArray<TodoItem> = [
  ...items(3, 'completed'),
  { content: 'Write the test for the dry run with 2 remotes', status: 'in_progress' },
  ...items(7, 'pending'),
  ...items(1, 'cancelled'),
];

const listMessages = (todos: ReadonlyArray<TodoItem>): ReadonlyArray<SessionMessage> => [
  user(),
  callReply('msg_list', todoCall(todos)),
];

type Setup = Pick<NonNullable<Parameters<typeof fakeHost>[0]>, 'commands' | 'statuses'> & {
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  // The first reverted message of the session.
  readonly revert?: () => string | undefined;
  readonly width?: number;
};

// Draws the Sidebar and gives the rows of `Todo`.
async function open({
  messages = () => listMessages(EXAMPLE),
  revert = () => undefined,
  width = 37,
  ...rest
}: Setup = {}): Promise<Screen> {
  const fake = fakeHost({
    ...rest,
    messages: () => ({ ses_1: messages() }),
    reverts: () => ({ ses_1: revert() }),
  });
  return onlyPlugin(await openSidebar(fake, fakeGit().git, { width }), 'Todo');
}

describe('the Sidebar plugin Todo', () => {
  test('shows the numbers, the strip, and the complete name of the item in progress', async () => {
    const screen = await open();
    expect(await screen.frame()).toEqual([
      '▼ Todo:                          3/11',
      '',
      '  ━━ ━━ ━━ ━━ ── ── ── ── ── ── ── ──',
      '',
      `  ${STILL}  Write the test for the dry run`,
      '     with 2 remotes',
    ]);
    screen.destroy();
  });

  test('shows a mark and a count for each status in the title row when folded', async () => {
    const screen = await open();
    await screen.frame();
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual([
      `▶\uFE0E Todo:        ${STILL}  1  ${DONE}  3  ${WAITING}  7  ${OFF}  1`,
    ]);
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<SessionMessage>]>([
    ['before the first message', []],
    ['with no completed call', [user(), callReply('msg_1')]],
    [
      'after the agent cleared the list',
      [...listMessages(EXAMPLE), callReply('msg_2', todoCall([]))],
    ],
  ])('shows no tasks yet and an empty title row %s', async (_case, messages) => {
    const screen = await open({ messages: () => messages });
    expect(await screen.frame()).toEqual(['▼ Todo:', '', '  no tasks yet']);
    expect(screen.fg(2, 2)).toEqual(theme.text.muted);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Todo:']);
    screen.destroy();
  });

  test('shows all done with the done mark when each item is completed or cancelled', async () => {
    const screen = await open({
      messages: () => listMessages([...items(2, 'completed'), ...items(1, 'cancelled')]),
    });
    expect(await screen.frame()).toEqual([
      '▼ Todo:                           2/2',
      '',
      `  ${'━'.repeat(11)} ${'━'.repeat(11)} ${'─'.repeat(11)}`,
      '',
      `  ${DONE}  all done`,
    ]);
    expect(screen.fg(4, 2)).toEqual(theme.text.feedback.success.base);
    expect(screen.fg(4, 5)).toEqual(theme.text.muted);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual([
      `▶\uFE0E Todo:                    ${DONE}  2  ${OFF}  1`,
    ]);
    screen.destroy();
  });

  test('draws each part of the strip, each mark, and each name in its color', async () => {
    const screen = await open();
    await screen.frame();
    const { base, muted, faint, feedback } = theme.text;
    // The first column of each part of the strip.
    expect(EXAMPLE.map((_, index) => screen.fg(2, 2 + 3 * index))).toEqual([
      ...Array.from({ length: 3 }, () => feedback.success.base),
      feedback.warning.base,
      ...Array.from({ length: 8 }, () => faint),
    ]);
    expect({ count: screen.fg(0, 33), mark: screen.fg(4, 2), name: screen.fg(5, 5) }).toEqual({
      count: muted,
      mark: feedback.warning.base,
      name: base,
    });
    await screen.click(0, 0);
    await screen.frame();
    // The column of each mark and of each count.
    expect([15, 18, 21, 24, 27, 30, 33, 36].map((column) => screen.fg(0, column))).toEqual([
      feedback.warning.base,
      feedback.warning.base,
      feedback.success.base,
      feedback.success.base,
      faint,
      faint,
      faint,
      faint,
    ]);
    screen.destroy();
  });

  test('shows the name of each item in progress', async () => {
    const screen = await open({
      messages: () =>
        listMessages([
          { content: 'Read the parser', status: 'in_progress' },
          ...items(1, 'pending'),
          { content: 'Write a file name that does not fit in 1 row', status: 'in_progress' },
        ]),
    });
    expect((await screen.frame()).slice(4)).toEqual([
      `  ${STILL}  Read the parser`,
      `  ${STILL}  Write a file name that does not`,
      '     fit in 1 row',
    ]);
    screen.destroy();
  });

  test('breaks a word that is longer than the row', async () => {
    const path = 'src/plugins/todo/current-items-of-the-list.tsx';
    const screen = await open({
      messages: () => listMessages([{ content: path, status: 'in_progress' }]),
    });
    const rows = (await screen.frame()).slice(4);
    expect(rows.every((row) => Array.from(row).length <= 37)).toBe(true);
    expect(rows.map((row) => Array.from(row).slice(5).join('')).join('')).toBe(path);
    screen.destroy();
  });

  test('shows the first pending item when no item is in progress', async () => {
    const screen = await open({
      messages: () => listMessages([...items(1, 'completed'), ...items(2, 'pending')]),
    });
    expect((await screen.frame()).slice(4)).toEqual([`  ${WAITING}  pending 1`]);
    expect(screen.fg(4, 2)).toEqual(theme.text.faint);
    expect(screen.fg(4, 5)).toEqual(theme.text.base);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual([
      `▶\uFE0E Todo:                    ${DONE}  1  ${WAITING}  2`,
    ]);
    screen.destroy();
  });

  test('shows an unknown status as pending, and does not count an item with no text', async () => {
    const screen = await open({
      messages: () =>
        listMessages([
          ...items(1, 'completed'),
          { content: '', status: 'in_progress' },
          { content: ' \n', status: 'completed' },
          { content: 'Ask the user', status: 'blocked' },
        ]),
    });
    expect(await screen.frame()).toEqual([
      '▼ Todo:                           1/2',
      '',
      `  ${'━'.repeat(17)} ${'─'.repeat(17)}`,
      '',
      `  ${WAITING}  Ask the user`,
    ]);
    screen.destroy();
  });

  test.each(['streaming', 'running', 'error'] as const)(
    'keeps the previous list while the newest call has the state %s',
    async (state) => {
      const screen = await open({
        messages: () => [
          ...listMessages(EXAMPLE),
          callReply('msg_2', todoCall(items(2, 'pending'), state)),
        ],
      });
      expect((await screen.frame())[0]).toBe('▼ Todo:                          3/11');
      screen.destroy();
    },
  );

  test('shows the list of the newest completed call, also when 1 reply has 2 calls', async () => {
    const [messages, setMessages] = createSignal(listMessages(EXAMPLE));
    const screen = await open({ messages });
    expect((await screen.frame())[0]).toBe('▼ Todo:                          3/11');
    setMessages([
      ...listMessages(EXAMPLE),
      callReply('msg_2', todoCall(items(4, 'pending')), todoCall(items(5, 'pending'))),
      user('msg_3'),
      callReply('msg_4', { type: 'tool', name: 'read', state: { status: 'completed', input: {} } }),
    ]);
    expect((await screen.frame())[0]).toBe('▼ Todo:                           0/5');
    screen.destroy();
  });

  test('shows the list from before a revert, and the newer list after the cancel', async () => {
    const [revert, setRevert] = createSignal<string>();
    const screen = await open({
      messages: () => [
        user('msg_1'),
        callReply('msg_2', todoCall(items(2, 'completed'))),
        user('msg_3'),
        callReply('msg_4', todoCall(items(3, 'completed'))),
      ],
      revert,
    });
    const title = async (): Promise<string | undefined> => (await screen.frame())[0];
    expect(await title()).toBe('▼ Todo:                           3/3');
    setRevert('msg_3');
    expect(await title()).toBe('▼ Todo:                           2/2');
    setRevert('msg_1');
    expect(await screen.frame()).toEqual(['▼ Todo:', '', '  no tasks yet']);
    setRevert(undefined);
    expect(await title()).toBe('▼ Todo:                           3/3');
    screen.destroy();
  });

  test('shows the list of the new session after a change of the session tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const fake = fakeHost({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site', ses_3: '/srv/new' }),
      messages: () => ({
        ses_1: listMessages(EXAMPLE),
        ses_2: listMessages(items(2, 'pending')),
      }),
    });
    const screen = onlyPlugin(
      await openSidebar(fake, fakeGit().git, { sessionID, width: 37 }),
      'Todo',
    );
    expect((await screen.frame())[0]).toBe('▼ Todo:                          3/11');
    setSessionID('ses_2');
    expect(await screen.frame()).toEqual([
      '▼ Todo:                           0/2',
      '',
      `  ${'─'.repeat(17)} ${'─'.repeat(17)}`,
      '',
      `  ${WAITING}  pending 1`,
    ]);
    setSessionID('ses_3');
    expect(await screen.frame()).toEqual(['▼ Todo:', '', '  no tasks yet']);
    screen.destroy();
  });

  test.each(['replace', 'append'])(
    'shows expanded and directly after Speed with sidebarMode %o',
    async (sidebarMode) => {
      const fake = fakeHost({ options: { sidebarMode } });
      const screen = await openSidebar(fake, fakeGit().git, { width: 37 });
      expect((await screen.frame()).slice(9)).toEqual([
        '▼ Speed:',
        '',
        '  –                –                –',
        '  TTFT             PP              TG',
        '',
        '─'.repeat(37),
        '▼ Todo:',
        '',
        '  no tasks yet',
      ]);
      screen.destroy();
    },
  );
});

// The items are completed and pending in turn, so each glyph tells the item of its column.
const inTurn = (count: number): ReadonlyArray<TodoItem> =>
  Array.from({ length: count }, (_, index) => ({
    content: `item ${index + 1}`,
    status: index % 2 === 0 ? 'completed' : 'pending',
  }));

describe('the strip of Todo', () => {
  test.each([
    [1, '━'.repeat(35)],
    [5, '━━━━━━ ────── ━━━━━━ ────── ━━━━━━━'],
    [18, '━ ─ '.repeat(9).trimEnd()],
    [19, '━──━━──━━──━──━━──━━──━──━━──━━──━━'],
    [35, `${'━─'.repeat(17)}━`],
    // The last column has 2 items.
    [36, `${'━─'.repeat(17)}─`],
    // Each group of 8 items has 7 columns.
    [40, '━─━─━──'.repeat(5)],
  ])('fills the 35 columns of the body with %i items', async (count, strip) => {
    const screen = await open({ messages: () => listMessages(inTurn(count)) });
    expect((await screen.frame())[2]).toBe(`  ${strip}`);
    screen.destroy();
  });

  test.each([
    [5, '━━ ── ━━ ── ━━'],
    [8, '━──━━──━──━━──'],
    // Each column has 2 items.
    [28, '─'.repeat(14)],
  ])('fills the 14 columns of a narrow body with %i items', async (count, strip) => {
    const screen = await open({ messages: () => listMessages(inTurn(count)), width: 16 });
    expect((await screen.frame())[2]).toBe(`  ${strip}`);
    screen.destroy();
  });

  test.each([
    ['in_progress', 'pending', '━', theme.text.feedback.warning.base],
    ['in_progress', 'completed', '━', theme.text.feedback.warning.base],
    ['in_progress', 'cancelled', '━', theme.text.feedback.warning.base],
    ['pending', 'completed', '─', theme.text.faint],
    ['completed', 'cancelled', '━', theme.text.feedback.success.base],
  ])('shows %s in a column that it shares with %s', async (first, second, glyph, color) => {
    const pair = [...items(1, first), ...items(1, second)];
    const shared = async (todos: ReadonlyArray<TodoItem>): Promise<void> => {
      // Each of the 35 columns has 2 items.
      const list = Array.from({ length: 35 }, () => todos).flat();
      const screen = await open({ messages: () => listMessages(list) });
      expect((await screen.frame())[2]).toBe(`  ${glyph.repeat(35)}`);
      expect(screen.fg(2, 2)).toEqual(color);
      screen.destroy();
    };
    await shared(pair);
    await shared(pair.toReversed());
  });
});

describe('the mark of the item in progress in Todo', () => {
  const FRAME_MS = 100;
  const FIRST = '\u{F0A9E}';
  const SECOND = '\u{F0A9F}';

  test('moves in the body and in the folded title row while the session runs, and then stands still', async () => {
    const [status, setStatus] = createSignal<'idle' | 'running'>('running');
    const screen = await open({ statuses: () => ({ ses_1: status() }) });
    const bodyMark = async (): Promise<string | undefined> =>
      (await screen.frame())[4]?.trim().split(' ')[0];
    const titleMark = async (): Promise<string | undefined> =>
      (await screen.frame())[0]?.split(/ +/)[2];
    expect(await bodyMark()).toBe(FIRST);
    await screen.advance(FRAME_MS);
    expect(await bodyMark()).toBe(SECOND);
    setStatus('idle');
    expect(await bodyMark()).toBe(STILL);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    await screen.click(0, 0);
    expect(await titleMark()).toBe(STILL);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    setStatus('running');
    const start = await titleMark();
    await screen.advance(FRAME_MS);
    const next = await titleMark();
    expect(next).not.toBe(start);
    expect([start, next]).not.toContain(undefined);
    screen.destroy();
  });

  test('stands still in a running session when the animations are off', async () => {
    const screen = await open({
      statuses: () => ({ ses_1: 'running' }),
      commands: () => [
        { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
      ],
    });
    expect((await screen.frame())[4]).toBe(`  ${STILL}  Write the test for the dry run`);
    expect(await screen.advance(5 * FRAME_MS)).toBe(0);
    await screen.click(0, 0);
    expect((await screen.frame())[0]).toContain(`${STILL}  1`);
    screen.destroy();
  });
});
