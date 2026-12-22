import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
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
    // Between 2 steps, TG is the estimate from the ended step: 100 tokens in 2 s.
    setMessages([user(), ended, step({ created: 3000 })]);
    expect(await values(screen)).toEqual(['0.5s', '2k t/s', '~50 t/s']);
    // A step with no text yet does not change the estimate.
    setMessages([user(), ended, step({ created: 3000, firstToken: 3500 })]);
    expect(await values(screen)).toEqual(['0.5s', '2k t/s', '~50 t/s']);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Speed:                      ~50 t/s']);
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

// The clock and the timers that a test moves. The test renderer uses `setTimeout` and `setImmediate`, so they stay real.
const CLOCK: Array<'Date' | 'setInterval' | 'clearInterval'> = [
  'Date',
  'setInterval',
  'clearInterval',
];

// A new piece of the text of a reply.
const text = (
  length: number,
  assistantMessageID = 'msg_step_0',
  sessionID = 'ses_1',
): Parameters<ReturnType<typeof fakeHost>['stream']>[1] => ({
  sessionID,
  assistantMessageID,
  delta: 'x'.repeat(length),
});

const REFRESH_MS = 500;

// A reply that got its first token at 1 s, which is the start time of the tests.
const RUNNING: ReadonlyArray<SessionMessage> = [user(), step({ created: 0, firstToken: 1000 })];

const DONE: ReadonlyArray<SessionMessage> = [
  user(),
  step({ created: 0, firstToken: 1000, streamed: 2000, completed: 2100 }, tokens(500, 70)),
  idle,
];

type Live = {
  readonly screen: Screen;
  readonly fake: ReturnType<typeof fakeHost>;
  readonly setMessages: (messages: ReadonlyArray<SessionMessage>) => void;
};

// Draws the Sidebar with a running reply in the session `ses_1`.
async function openRunning(start = RUNNING): Promise<Live> {
  const [messages, setMessages] = createSignal(start);
  const fake = fakeHost({ messages: () => ({ ses_1: messages() }) });
  const screen = onlyPlugin(await openSidebar(fake, fakeGit().git, { width: 37 }), 'Speed');
  await screen.frame();
  return {
    screen,
    fake,
    setMessages: (next) => {
      setMessages(next);
    },
  };
}

// The TG of the 15 turns in the example of the spec.
const SPEEDS = [44, 51, 47, 62, 58, 39, 45, 52, 55, 41, 49, 53, 60, 46, 48];

// The messages of a turn that ended, with the TG `speed`. The first token comes after 1 s, and the text takes 1 s.
const turn = (speed: number, index: number): ReadonlyArray<SessionMessage> => {
  const created = index * 10_000;
  return [
    user(`msg_user_${index}`),
    step(
      { created, firstToken: created + 1000, streamed: created + 2000, completed: created + 2000 },
      tokens(500, speed),
    ),
    { id: `msg_idle_${index}`, type: 'idle' },
  ];
};

const turns = (speeds: ReadonlyArray<number>): ReadonlyArray<SessionMessage> =>
  speeds.flatMap(turn);

// The 3 rows of the chart, below the blank row that separates it from the names.
const chart = async (screen: Screen): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).slice(5);

// A chart row in a Sidebar of `width` columns: the bars at the left edge and the scale at the right edge.
const chartRow = (bars: string, scale = '', width = 37): string =>
  `  ${bars.padEnd(width - 2 - scale.length)}${scale}`.trimEnd();

// The user stopped the turn before its first token.
const STOPPED = [user('msg_stopped'), step({ created: 900_000 }), idle];

const { muted, faint } = theme.text;
const accent = theme.hue.accent[500];

describe('the chart of TG', () => {
  test('shows the example of the spec with its colors', async () => {
    // The last turn has the values of the example: TTFT 1.2 s, 11,280 prompt tokens, and TG 48.
    const created = 140_000;
    const last = step(
      { created, firstToken: created + 1200, streamed: created + 2200, completed: created + 2200 },
      tokens(11_280, 48),
    );
    const screen = await open({
      messages: () => [...turns(SPEEDS.slice(0, -1)), user('msg_last'), last, idle],
    });
    expect(await screen.frame()).toEqual([
      '▼ Speed:',
      '',
      '  1.2s          9.4k t/s       48 t/s',
      NAMES,
      '',
      '     █▄   ▁   ▆                    62',
      '   ▅▁██  ▆█ ▃▇█ ▂',
      '  ▆████▁▇██▃█████                  39',
    ]);
    const rows = [5, 6, 7];
    expect({
      older: [screen.fg(5, 5), screen.fg(6, 14), screen.fg(7, 2), screen.fg(7, 15)],
      last: [screen.fg(6, 16), screen.fg(7, 16)],
      scale: [screen.fg(5, 35), screen.fg(7, 36)],
      bold: rows.map((row) => screen.bold(row, 5)),
    }).toEqual({
      older: [muted, muted, muted, muted],
      last: [accent, accent],
      scale: [faint, faint],
      bold: [false, false, false],
    });
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Speed:                       48 t/s']);
    screen.destroy();
  });

  test('shows only when 2 turns have a TG, and leaves no blank row without the chart', async () => {
    const [messages, setMessages] = createSignal(turns([10]));
    const screen = await open({ messages });
    expect(await chart(screen)).toEqual([]);
    // The title row, a blank row, the 2 rows of the columns, and the blank row of each Sidebar plugin.
    expect(screen.height()).toBe(5);
    setMessages([...turns([10]), ...STOPPED]);
    expect(await chart(screen)).toEqual([]);
    expect(screen.height()).toBe(5);
    setMessages(turns([10, 20]));
    expect(await chart(screen)).toEqual([
      chartRow(' █', '20'),
      chartRow(' █'),
      chartRow('▁█', '10'),
    ]);
    expect(screen.height()).toBe(9);
    screen.destroy();
  });

  test('draws no bar for an older turn with no TG', async () => {
    const screen = await open({
      messages: () => [...turns([10]), ...STOPPED, ...turn(20, 100)],
    });
    expect(await chart(screen)).toEqual([
      chartRow(' █', '20'),
      chartRow(' █'),
      chartRow('▁█', '10'),
    ]);
    expect(screen.fg(7, 3)).toEqual(accent);
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<SessionMessage>]>([
    ['was stopped before the first token', STOPPED],
    ['has no step', [user('msg_new')]],
    ['waits for the first token', [user('msg_new'), step({ created: 900_000 })]],
  ])('draws no bar in the accent color when the last turn %s', async (_case, last) => {
    const screen = await open({ messages: () => [...turns([10, 20]), ...last] });
    expect(await chart(screen)).toEqual([
      chartRow(' █', '20'),
      chartRow(' █'),
      chartRow('▁█', '10'),
    ]);
    expect([screen.fg(7, 2), screen.fg(7, 3)]).toEqual([muted, muted]);
    screen.destroy();
  });

  test('draws equal values with half of the height', async () => {
    const screen = await open({ messages: () => turns([48, 48, 48]) });
    expect(await chart(screen)).toEqual([
      chartRow('', '48'),
      chartRow('▄▄▄'),
      chartRow('███', '48'),
    ]);
    screen.destroy();
  });

  // The body is 2 columns narrower than the Sidebar. 1 column stays empty between the bars and the scale.
  test.each([
    ['30 bars for 31 turns', 37, 31, 30, 30, '30'],
    ['fewer bars in a narrow body', 22, 31, 17, 30, '30'],
    ['fewer bars next to a wide scale', 37, 31, 29, 12_500, '12.5k'],
  ])(
    'shows %s, with a scale of only these turns',
    async (_case, width, count, shown, top, label) => {
      const hidden = Array.from({ length: count - shown }, () => top * 3);
      const middle = Array.from({ length: shown - 2 }, () => 10);
      const screen = await open({ width, messages: () => turns([...hidden, 10, ...middle, top]) });
      const blank = ' '.repeat(shown - 1);
      expect(await chart(screen)).toEqual([
        chartRow(`${blank}█`, label, width),
        chartRow(`${blank}█`, '', width),
        chartRow(`${'▁'.repeat(shown - 1)}█`, '10', width),
      ]);
      screen.destroy();
    },
  );

  test('draws no bar for a turn whose user message is not there', async () => {
    const [messages, setMessages] = createSignal(turns([90, 10, 20]).slice(1));
    const screen = await open({ messages });
    expect(await chart(screen)).toEqual([
      chartRow(' █', '20'),
      chartRow(' █'),
      chartRow('▁█', '10'),
    ]);
    setMessages(turns([90, 10]).slice(1));
    expect(await chart(screen)).toEqual([]);
    screen.destroy();
  });

  test('removes the bars of the reverted turns, and shows them again after the cancel', async () => {
    const [revert, setRevert] = createSignal<string>();
    const screen = await open({ messages: () => turns([10, 20, 10]), revert });
    const all = [chartRow(' █', '20'), chartRow(' █'), chartRow('▁█▁', '10')];
    expect(await chart(screen)).toEqual(all);
    setRevert('msg_user_2');
    expect(await chart(screen)).toEqual([
      chartRow(' █', '20'),
      chartRow(' █'),
      chartRow('▁█', '10'),
    ]);
    expect(screen.fg(7, 3)).toEqual(accent);
    setRevert('msg_user_1');
    expect(await chart(screen)).toEqual([]);
    setRevert(undefined);
    expect(await chart(screen)).toEqual(all);
    expect([screen.fg(7, 3), screen.fg(7, 4)]).toEqual([muted, accent]);
    screen.destroy();
  });
});

describe('the live estimate of TG', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: CLOCK, now: 1000 });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('counts 4 characters of text and of reasoning as 1 token', async () => {
    const { screen, fake } = await openRunning();
    fake.stream('session.reasoning.delta', text(60));
    fake.stream('session.text.delta', text(30));
    vi.advanceTimersByTime(REFRESH_MS);
    // 22.5 tokens in 0.5 s.
    expect(await values(screen)).toEqual(['1.0s', '–', '~45 t/s']);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Speed:                      ~45 t/s']);
    expect(screen.fg(0, 30)).toEqual(theme.text.muted);
    screen.destroy();
  });

  test.each([
    ['expanded', false],
    ['folded', true],
  ])('changes each 500 ms with no new event when %s', async (_case, folded) => {
    const { screen, fake } = await openRunning();
    if (folded) {
      await screen.click(0, 0);
      await screen.frame();
    }
    const shown = async (): Promise<string | undefined> =>
      (await screen.frame())[folded ? 0 : 2]?.split(/ {2,}/).at(-1);
    fake.stream('session.text.delta', text(400));
    vi.advanceTimersByTime(REFRESH_MS);
    expect(await shown()).toBe('~200 t/s');
    vi.advanceTimersByTime(REFRESH_MS - 1);
    expect(await shown()).toBe('~200 t/s');
    vi.advanceTimersByTime(1);
    expect(await shown()).toBe('~100 t/s');
    screen.destroy();
  });

  test('does not draw again for each event', async () => {
    const { screen, fake } = await openRunning();
    const before = screen.redraws();
    fake.stream('session.text.delta', text(40));
    fake.stream('session.text.delta', text(40));
    await screen.frame();
    expect(screen.redraws()).toBe(before);
    screen.destroy();
  });

  test('uses the ended steps and the running step', async () => {
    vi.setSystemTime(2300);
    const { screen, fake } = await openRunning([
      user(),
      step(
        { created: 0, firstToken: 800, streamed: 1800, completed: 1900 },
        tokens(1000, 40, { reasoning: 10, cacheWrite: 200 }),
      ),
      step({ created: 2000, firstToken: 2300 }),
    ]);
    fake.stream('session.text.delta', text(800, 'msg_step_2000'));
    vi.advanceTimersByTime(2000);
    // 50 tokens in 1 s, and 200 tokens in 2 s.
    expect(await values(screen)).toEqual(['0.8s', '1.5k t/s', '~83 t/s']);
    screen.destroy();
  });

  // opencode ends the stream of a step before its tools run, and the step has no token counts until they stop.
  test('does not count the time of the tools of the running step', async () => {
    const { screen, fake, setMessages } = await openRunning();
    fake.stream('session.text.delta', text(400));
    vi.advanceTimersByTime(1000);
    setMessages([user(), step({ created: 0, firstToken: 1000, streamed: 2000 })]);
    vi.advanceTimersByTime(60_000);
    expect(await values(screen)).toEqual(['1.0s', '–', '~100 t/s']);
    screen.destroy();
  });

  test('does not count a failed step before the running step', async () => {
    const { screen, fake, setMessages } = await openRunning();
    fake.stream('session.text.delta', text(400));
    setMessages([
      user(),
      step({ created: 0, firstToken: 1000, completed: 1100 }),
      step({ created: 1200, firstToken: 1500 }),
    ]);
    vi.advanceTimersByTime(500);
    fake.stream('session.text.delta', text(200, 'msg_step_1200'));
    vi.advanceTimersByTime(1000);
    // 50 tokens in 1 s.
    expect(await values(screen)).toEqual(['1.0s', '–', '~50 t/s']);
    screen.destroy();
  });

  test('shows the final value with no ~ and stops the timer when the turn ends', async () => {
    const { screen, fake, setMessages } = await openRunning();
    // Only the timer of the Header runs after the turn.
    const running = vi.getTimerCount();
    fake.stream('session.text.delta', text(400));
    vi.advanceTimersByTime(REFRESH_MS);
    setMessages(DONE);
    expect(await values(screen)).toEqual(['1.0s', '500 t/s', '70 t/s']);
    expect(vi.getTimerCount()).toBe(running - 1);
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Speed:                       70 t/s']);
    expect(vi.getTimerCount()).toBe(running - 1);
    screen.destroy();
  });

  test('shows no estimate and stops the timer after an interruption', async () => {
    const { screen, fake, setMessages } = await openRunning();
    const running = vi.getTimerCount();
    fake.stream('session.text.delta', text(400));
    vi.advanceTimersByTime(REFRESH_MS);
    setMessages([...RUNNING, idle]);
    expect(await values(screen)).toEqual(['1.0s', '–', '–']);
    expect(vi.getTimerCount()).toBe(running - 1);
    screen.destroy();
  });

  test('runs 1 timer after a fold and after an unfold', async () => {
    const { screen } = await openRunning();
    const running = vi.getTimerCount();
    await screen.click(0, 0);
    await screen.frame();
    expect(vi.getTimerCount()).toBe(running);
    await screen.click(0, 0);
    await screen.frame();
    expect(vi.getTimerCount()).toBe(running);
    screen.destroy();
  });

  test.each<[string, (screen: Screen) => void]>([
    ['while the Sidebar is hidden', (screen) => screen.show(false)],
    ['after the Plugin stops', (screen) => screen.release()],
  ])('runs no timer %s', async (_case, stop) => {
    const { screen } = await openRunning();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    stop(screen);
    expect(vi.getTimerCount()).toBe(0);
    screen.destroy();
  });

  test('counts the text that arrives while the Sidebar is hidden', async () => {
    const { screen, fake } = await openRunning();
    fake.stream('session.text.delta', text(40));
    screen.show(false);
    fake.stream('session.text.delta', text(160));
    vi.advanceTimersByTime(1000);
    screen.show(true);
    // 50 tokens in 1 s.
    expect(await values(screen)).toEqual(['1.0s', '–', '~50 t/s']);
    screen.destroy();
  });

  test('keeps the text of each session when the session tab changes', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const fake = fakeHost({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/site' }),
      messages: () => ({
        ses_1: RUNNING,
        ses_2: [user(), step({ created: 500, firstToken: 1000 })],
      }),
    });
    const sidebar = await openSidebar(fake, fakeGit().git, { sessionID, width: 37 });
    const screen = onlyPlugin(sidebar, 'Speed');
    await screen.frame();
    fake.stream('session.text.delta', text(200));
    fake.stream('session.text.delta', text(400, 'msg_step_500', 'ses_2'));
    vi.advanceTimersByTime(1000);
    expect(await values(screen)).toEqual(['1.0s', '–', '~50 t/s']);
    setSessionID('ses_2');
    expect(await values(screen)).toEqual(['0.5s', '–', '~100 t/s']);
    fake.stream('session.text.delta', text(600));
    vi.advanceTimersByTime(1000);
    expect(await values(screen)).toEqual(['0.5s', '–', '~50 t/s']);
    setSessionID('ses_1');
    // 200 tokens in 2 s.
    expect(await values(screen)).toEqual(['1.0s', '–', '~100 t/s']);
    screen.destroy();
  });

  test('moves the last bar and the scale of the chart with the estimate', async () => {
    vi.setSystemTime(21_000);
    const waiting = [...turns([20, 40]), user('msg_new'), step({ created: 20_000 })];
    const { screen, fake, setMessages } = await openRunning(waiting);
    const older = [chartRow(' █', '40'), chartRow(' █'), chartRow('▁█', '20')];
    expect(await chart(screen)).toEqual(older);
    setMessages([...waiting.slice(0, -1), step({ created: 20_000, firstToken: 21_000 })]);
    expect(await chart(screen)).toEqual(older);
    expect(screen.fg(7, 3)).toEqual(muted);
    // 15 tokens in 0.5 s: 30 t/s is between the older values.
    fake.stream('session.text.delta', text(60, 'msg_step_20000'));
    vi.advanceTimersByTime(REFRESH_MS);
    expect(await chart(screen)).toEqual([
      chartRow(' █', '40'),
      chartRow(' █▅'),
      chartRow('▁██', '20'),
    ]);
    expect([screen.fg(7, 3), screen.fg(7, 4), screen.fg(6, 4)]).toEqual([muted, accent, accent]);
    // 15 tokens in 1 s: 15 t/s is the lowest value.
    vi.advanceTimersByTime(REFRESH_MS);
    expect(await chart(screen)).toEqual([
      chartRow(' █', '40'),
      chartRow(' █'),
      chartRow('▆█▁', '15'),
    ]);
    // 120 tokens in 1.5 s: 80 t/s is the highest value.
    fake.stream('session.text.delta', text(420, 'msg_step_20000'));
    vi.advanceTimersByTime(REFRESH_MS);
    expect(await chart(screen)).toEqual([
      chartRow('  █', '80'),
      chartRow(' ▁█'),
      chartRow('▁██', '20'),
    ]);
    screen.destroy();
  });

  test('shows no estimate for an older turn with a step that has no completed time', async () => {
    const { screen, fake, setMessages } = await openRunning([
      ...turns([10, 20]),
      user('msg_old'),
      step({ created: 20_000, firstToken: 21_000 }),
    ]);
    vi.setSystemTime(22_000);
    fake.stream('session.text.delta', text(400, 'msg_step_20000'));
    const running = vi.getTimerCount();
    setMessages([
      ...turns([10, 20]),
      user('msg_old'),
      step({ created: 20_000, firstToken: 21_000 }),
      ...turn(10, 3),
    ]);
    expect(await chart(screen)).toEqual([
      chartRow(' █', '20'),
      chartRow(' █'),
      chartRow('▁█▁', '10'),
    ]);
    expect(vi.getTimerCount()).toBe(running - 1);
    screen.destroy();
  });
});
