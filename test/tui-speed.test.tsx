import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import type { Screen } from './open-sidebar.tsx';
import { onlyPlugin, openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

type Reply = Extract<SessionMessage, { type: 'assistant' }>;
type Tokens = NonNullable<Reply['tokens']>;

const tokens = (
  input: number,
  output: number,
  rest: {
    readonly reasoning?: number;
    readonly cacheRead?: number;
    readonly cacheWrite?: number;
  } = {},
): Tokens => ({
  input,
  output,
  reasoning: rest.reasoning ?? 0,
  cache: { read: rest.cacheRead ?? 0, write: rest.cacheWrite ?? 0 },
});

// One step of a turn. The times are in milliseconds.
const step = (time: Reply['time'], used?: Tokens): Reply => ({
  id: `msg_step_${time.created}`,
  type: 'assistant',
  model: { id: 'opus', providerID: 'anthropic' },
  time,
  ...(used === undefined ? null : { tokens: used }),
});

const user = (id = 'msg_user'): SessionMessage => ({ id, type: 'user' });

// opencode adds it when a turn ends.
const idle: SessionMessage = { id: 'msg_idle', type: 'idle' };

// The example of the spec: TTFT 1.2 s, 11,280 prompt tokens, and 480 tokens in 10 s.
const EXAMPLE: ReadonlyArray<SessionMessage> = [
  user(),
  step(
    { created: 1000, firstToken: 2200, streamed: 12_200, completed: 12_300 },
    tokens(11_280, 480),
  ),
  idle,
];

const NAMES = '  TTFT             PP              TG';
const NO_VALUES = ['▼ Speed:', '', '  –                –                –', NAMES];

type Setup = {
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  readonly revert?: () => string | undefined;
  readonly width?: number;
};

// Draws the Sidebar and gives the rows of `Speed`.
async function open({
  messages = () => EXAMPLE,
  revert = () => undefined,
  width = 37,
}: Setup = {}): Promise<Screen> {
  const fake = fakeHost({
    reverts: () => ({ ses_1: revert() }),
    messages: () => ({ ses_1: messages() }),
  });
  return onlyPlugin(await openSidebar(fake, fakeGit().git, { width }), 'Speed');
}

// The 3 values of the expanded Sidebar plugin.
const values = async (screen: Screen): Promise<ReadonlyArray<string> | undefined> =>
  (await screen.frame())[2]?.trim().split(/ {2,}/);

describe('the Sidebar plugin Speed', () => {
  test('shows TTFT, PP, and TG of the last turn with the names below', async () => {
    const screen = await open();
    expect(await screen.frame()).toEqual([
      '▼ Speed:',
      '',
      '  1.2s          9.4k t/s       48 t/s',
      NAMES,
    ]);
    screen.destroy();
  });

  test('shows only TG in the title row when folded', async () => {
    const screen = await open();
    await screen.frame();
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Speed:                       48 t/s']);
    expect(screen.fg(0, 31)).toEqual(theme.text.muted);
    screen.destroy();
  });

  test('draws bold values in the base color and the names in the muted color', async () => {
    const screen = await open();
    await screen.frame();
    const columns = [2, 16, 31];
    const nameColumns = [2, 19, 35];
    const { base, muted } = theme.text;
    expect({
      values: columns.map((column) => screen.fg(2, column)),
      boldValues: columns.map((column) => screen.bold(2, column)),
      names: nameColumns.map((column) => screen.fg(3, column)),
      boldNames: nameColumns.map((column) => screen.bold(3, column)),
    }).toEqual({
      values: [base, base, base],
      boldValues: [true, true, true],
      names: [muted, muted, muted],
      boldNames: [false, false, false],
    });
    screen.destroy();
  });

  test.each([
    [30, '  1.2s      9.4k t/s    48 t/s', '  TTFT         PP           TG'],
    [
      52,
      '  1.2s                 9.4k t/s               48 t/s',
      '  TTFT                    PP                      TG',
    ],
  ])('uses the full width of a Sidebar of %i columns', async (width, first, second) => {
    const screen = await open({ width });
    expect((await screen.frame()).slice(2)).toEqual([first, second]);
    screen.destroy();
  });

  test('counts cache.write for PP and reasoning for TG, and does not count cache.read', async () => {
    const screen = await open({
      messages: () => [
        user(),
        step(
          { created: 0, firstToken: 800, streamed: 1800, completed: 1900 },
          tokens(1000, 40, { reasoning: 10, cacheRead: 500, cacheWrite: 200 }),
        ),
      ],
    });
    expect(await values(screen)).toEqual(['0.8s', '1.5k t/s', '50 t/s']);
    screen.destroy();
  });

  test('takes TTFT and PP from the first step, and TG from all steps with no tool time', async () => {
    const screen = await open({
      messages: () => [
        ...EXAMPLE,
        user('msg_user_2'),
        step(
          { created: 20_000, firstToken: 20_500, streamed: 21_500, completed: 21_600 },
          tokens(100, 30),
        ),
        // The tools run for 60 s before each of the next steps.
        step(
          { created: 81_600, firstToken: 83_600, streamed: 84_600, completed: 84_700 },
          tokens(9000, 60),
        ),
        step(
          { created: 144_700, firstToken: 145_700, streamed: 147_700, completed: 147_800 },
          tokens(9000, 150),
        ),
        idle,
      ],
    });
    // 240 tokens in 4 s.
    expect(await values(screen)).toEqual(['0.5s', '200 t/s', '60 t/s']);
    screen.destroy();
  });

  test('shows a TTFT of many seconds with 1 decimal', async () => {
    const screen = await open({
      messages: () => [
        user(),
        step(
          { created: 0, firstToken: 14_600, streamed: 15_600, completed: 15_600 },
          tokens(1460, 9),
        ),
      ],
    });
    expect(await values(screen)).toEqual(['14.6s', '100 t/s', '9 t/s']);
    screen.destroy();
  });

  // The first token and the end of the stream are 10 s apart, so each speed is a tenth of its tokens.
  test.each([
    [9994, '999 t/s'],
    [9996, '1k t/s'],
    [10_000, '1k t/s'],
    [94_000, '9.4k t/s'],
    [1_240_000, '124k t/s'],
  ])('shows %i tokens in 10 s as %s', async (amount, text) => {
    const screen = await open({
      messages: () => [
        user(),
        step(
          { created: 0, firstToken: 10_000, streamed: 20_000, completed: 20_000 },
          tokens(amount, amount),
        ),
      ],
    });
    expect(await values(screen)).toEqual(['10.0s', text, text]);
    await screen.click(0, 0);
    expect((await screen.frame())[0]?.endsWith(` ${text}`)).toBe(true);
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<SessionMessage>]>([
    ['before the first message', []],
    ['before the first reply', [user()]],
    [
      'while the turn waits for the first token',
      [...EXAMPLE, user('msg_2'), step({ created: 20_000 })],
    ],
    ['after a new prompt with no step', [...EXAMPLE, user('msg_2')]],
    ['after an interruption before the first token', [user(), step({ created: 0 }), idle]],
  ])('shows a dash for each value %s', async (_case, messages) => {
    const screen = await open({ messages: () => messages });
    expect(await screen.frame()).toEqual(NO_VALUES);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Speed:                            –']);
    screen.destroy();
  });

  test('shows each value when the running turn has it', async () => {
    const first = { created: 0, firstToken: 500 };
    const ended = step({ ...first, streamed: 2500, completed: 2600 }, tokens(1000, 100));
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([
      user(),
      step(first),
    ]);
    const screen = await open({ messages });
    expect(await values(screen)).toEqual(['0.5s', '–', '–']);
    setMessages([user(), ended, step({ created: 3000 })]);
    expect(await values(screen)).toEqual(['0.5s', '2k t/s', '–']);
    setMessages([user(), ended, step({ created: 3000, firstToken: 3500 })]);
    expect(await values(screen)).toEqual(['0.5s', '2k t/s', '–']);
    await screen.click(0, 0);
    expect((await screen.frame())[0]?.endsWith(' –')).toBe(true);
    await screen.click(0, 0);
    setMessages([
      user(),
      ended,
      step({ created: 3000, firstToken: 3500, streamed: 4500, completed: 4600 }, tokens(1200, 20)),
      idle,
    ]);
    // 120 tokens in 3 s.
    expect(await values(screen)).toEqual(['0.5s', '2k t/s', '40 t/s']);
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<SessionMessage>]>([
    // An interrupted step can have no completed time.
    ['an interrupted reply', [step({ created: 0, firstToken: 700 }), idle]],
    ['a failed reply', [step({ created: 0, firstToken: 700, completed: 900 })]],
  ])('shows only TTFT after %s', async (_case, ended) => {
    const screen = await open({ messages: () => [...EXAMPLE, user('msg_2'), ...ended] });
    expect(await values(screen)).toEqual(['0.7s', '–', '–']);
    await screen.click(0, 0);
    expect((await screen.frame())[0]?.endsWith(' –')).toBe(true);
    screen.destroy();
  });

  test('takes TG from the ended steps when the user interrupts a later step', async () => {
    const screen = await open({
      messages: () => [...EXAMPLE.slice(0, 2), step({ created: 13_000, firstToken: 13_500 }), idle],
    });
    expect(await values(screen)).toEqual(['1.2s', '9.4k t/s', '48 t/s']);
    screen.destroy();
  });

  // After a resume, opencode holds only the newest messages.
  test('shows only TG when opencode does not hold the user message of the last turn', async () => {
    const screen = await open({ messages: () => EXAMPLE.slice(1) });
    expect(await values(screen)).toEqual(['–', '–', '48 t/s']);
    screen.destroy();
  });

  test('shows the last turn before a revert, and the previous values after the cancel', async () => {
    const [revert, setRevert] = createSignal<string>();
    const screen = await open({
      messages: () => [
        ...EXAMPLE,
        user('msg_user_2'),
        step(
          { created: 20_000, firstToken: 20_500, streamed: 21_500, completed: 21_600 },
          tokens(100, 30),
        ),
        idle,
      ],
      revert,
    });
    const last = ['0.5s', '200 t/s', '30 t/s'];
    expect(await values(screen)).toEqual(last);
    setRevert('msg_user_2');
    expect(await values(screen)).toEqual(['1.2s', '9.4k t/s', '48 t/s']);
    setRevert('msg_user');
    expect(await values(screen)).toEqual(['–', '–', '–']);
    setRevert(undefined);
    expect(await values(screen)).toEqual(last);
    screen.destroy();
  });

  test('shows the values of the new session after a change of the session tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const fake = fakeHost({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site' }),
      messages: () => ({
        ses_1: EXAMPLE,
        ses_2: [
          user(),
          step({ created: 0, firstToken: 500, streamed: 1500, completed: 1600 }, tokens(100, 30)),
        ],
      }),
    });
    const sidebar = await openSidebar(fake, fakeGit().git, { sessionID, width: 37 });
    const screen = onlyPlugin(sidebar, 'Speed');
    expect(await values(screen)).toEqual(['1.2s', '9.4k t/s', '48 t/s']);
    setSessionID('ses_2');
    expect(await values(screen)).toEqual(['0.5s', '200 t/s', '30 t/s']);
    screen.destroy();
  });

  test.each(['replace', 'append'])(
    'shows expanded and directly after Context with sidebarMode %o',
    async (sidebarMode) => {
      const fake = fakeHost({ options: { sidebarMode } });
      const screen = await openSidebar(fake, fakeGit().git, { width: 37 });
      expect((await screen.frame()).slice(4)).toEqual([
        '▼ Context:                          0',
        '',
        '  no limit known',
        '',
        '─'.repeat(37),
        ...NO_VALUES,
      ]);
      screen.destroy();
    },
  );
});
