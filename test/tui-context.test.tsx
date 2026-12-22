import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { Model, SessionMessage } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost, locationKey } from './fake-host.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';
import { theme } from './render.ts';

const APP = '/srv/app';

// The rows of the Header: the path, a blank row, the rule, and a blank row.
const HEADER_ROWS = 4;

type Reply = Extract<SessionMessage, { type: 'assistant' }>;
type Tokens = NonNullable<Reply['tokens']>;

const tokens = (
  cacheRead: number,
  input: number,
  output: number,
  rest: { readonly cacheWrite?: number; readonly reasoning?: number } = {},
): Tokens => ({
  input,
  output,
  reasoning: rest.reasoning ?? 0,
  cache: { read: cacheRead, write: rest.cacheWrite ?? 0 },
});

// A reply with tokens ended. A reply with no tokens still runs.
const reply = (used?: Tokens, id = 'opus', providerID = 'anthropic'): Reply => ({
  id: 'msg_reply',
  type: 'assistant',
  model: { id, providerID },
  time: used === undefined ? {} : { completed: 1 },
  ...(used === undefined ? null : { tokens: used }),
});

// opencode adds it when a turn ends.
const idle: SessionMessage = { id: 'msg_idle', type: 'idle' };

// A reply that ended with no tokens. An interrupted step can have no completed time.
const failedReply: Reply = { ...reply(), time: { completed: 1 } };
const interrupted: ReadonlyArray<SessionMessage> = [reply(), idle];

const user = (id = 'msg_user'): SessionMessage => ({ id, type: 'user' });

const compaction = (status: 'running' | 'completed' | 'failed'): SessionMessage => ({
  id: 'msg_compaction',
  type: 'compaction',
  status,
});

const model = (context: number, id = 'opus', providerID = 'anthropic'): Model => ({
  id,
  providerID,
  limit: { context },
});

// The prompt has selected the model that `model` and `reply` give by default.
const selectedModel = (): { providerID: string; modelID: string } => ({
  providerID: 'anthropic',
  modelID: 'opus',
});

// The example of the spec.
const EXAMPLE = tokens(109_300, 11_250, 3481);

type Setup = Omit<
  NonNullable<Parameters<typeof fakeHost>[0]>,
  'messages' | 'models' | 'reverts'
> & {
  // The first reverted message of the session `ses_1`.
  readonly revert?: () => string | undefined;
  // The messages of the session `ses_1`.
  readonly messages?: () => ReadonlyArray<SessionMessage>;
  // The model list of the session folder.
  readonly models?: () => ReadonlyArray<Model> | undefined;
  readonly width?: number;
};

// Draws the Sidebar. Row 0 of `frame`, `fg`, and `click` is the title row of `Context`.
async function open({
  messages = () => [reply(EXAMPLE)],
  models = () => [model(200_000)],
  revert = () => undefined,
  width = 37,
  ...input
}: Setup = {}): Promise<Screen> {
  const fake = fakeHost({
    ...input,
    reverts: () => ({ ses_1: revert() }),
    messages: () => ({ ses_1: messages() }),
    models: () => ({ [APP]: models() }),
  });
  return belowHeader(await openSidebar(fake, fakeGit().git, { width }));
}

const belowHeader = (screen: Screen): Screen => ({
  ...screen,
  frame: async () => (await screen.frame()).slice(HEADER_ROWS),
  fg: (row, column) => screen.fg(row + HEADER_ROWS, column),
  click: async (x, y) => {
    await screen.click(x, y + HEADER_ROWS);
  },
});

describe('the Sidebar plugin Context', () => {
  test('shows the title row, the bar, and a row for each part', async () => {
    const screen = await open();
    expect(await screen.frame()).toEqual([
      '▼ Context:           124k / 200k  62%',
      '',
      '  ███████████████████▓▓▒░░░░░░░░░░░░░',
      '  █ from the cache               109k',
      '  ▓ new input                   11.3k',
      '  ▒ last reply                   3.5k',
    ]);
    screen.destroy();
  });

  test('shows the same title row when folded', async () => {
    const screen = await open();
    await screen.frame();
    await screen.click(0, 0);
    expect(await screen.frame()).toEqual(['▶\uFE0E Context:           124k / 200k  62%']);
    expect([21, 34].map((column) => screen.fg(0, column))).toEqual([
      theme.text.muted,
      theme.text.feedback.warning.base,
    ]);
    screen.destroy();
  });

  test('draws each glyph and each text in its color', async () => {
    const screen = await open();
    await screen.frame();
    const { muted, base, faint, feedback } = theme.text;
    const accent = theme.hue.accent[500];
    expect({
      title: [21, 30, 34].map((column) => screen.fg(0, column)),
      bar: [2, 21, 23, 24].map((column) => screen.fg(2, column)),
      cache: [2, 4, 33].map((column) => screen.fg(3, column)),
      input: [2, 4, 32].map((column) => screen.fg(4, column)),
      reply: [2, 4, 33].map((column) => screen.fg(5, column)),
    }).toEqual({
      title: [muted, muted, feedback.warning.base],
      bar: [accent, feedback.warning.base, feedback.success.base, faint],
      cache: [accent, muted, base],
      input: [feedback.warning.base, muted, base],
      reply: [feedback.success.base, muted, base],
    });
    screen.destroy();
  });

  test('counts cache.write as new input and reasoning as the last reply', async () => {
    const screen = await open({
      messages: () => [reply(tokens(100, 20, 3, { cacheWrite: 400, reasoning: 50 }))],
      models: () => [model(1000)],
    });
    const rows = await screen.frame();
    expect(rows[0]).toBe('▼ Context:              573 / 1k  57%');
    expect(rows.slice(3)).toEqual([
      '  █ from the cache                100',
      '  ▓ new input                     420',
      '  ▒ last reply                     53',
    ]);
    screen.destroy();
  });

  test.each([
    [49, theme.text.feedback.success.base],
    [50, theme.text.feedback.warning.base],
    [84, theme.text.feedback.warning.base],
    [85, theme.text.feedback.error.base],
  ])('draws %i%% in the color of its level', async (percent, color) => {
    const screen = await open({
      messages: () => [reply(tokens(percent, 0, 0))],
      models: () => [model(100)],
    });
    expect((await screen.frame())[0]?.endsWith(`${percent} / 100  ${percent}%`)).toBe(true);
    expect(screen.fg(0, 34)).toEqual(color);
    screen.destroy();
  });

  // The body is 2 columns narrower than the Sidebar.
  test.each<[string, Tokens, number, string]>([
    ['the full width of a narrow body', EXAMPLE, 30, `${'█'.repeat(15)}▓▓▒${'░'.repeat(10)}`],
    ['the full width of a wide body', EXAMPLE, 52, `${'█'.repeat(27)}▓▓▓▒${'░'.repeat(19)}`],
    ['1 cell for each part with few tokens', tokens(1, 1, 1), 37, `█▓▒${'░'.repeat(32)}`],
    [
      'no cell for a part with 0 tokens',
      tokens(0, 100_000, 0),
      22,
      '▓'.repeat(10) + '░'.repeat(10),
    ],
    [
      'a full bar at the limit',
      tokens(100_000, 60_000, 40_000),
      22,
      '█'.repeat(10) + '▓'.repeat(6) + '▒'.repeat(4),
    ],
    // The parts have 6.67 cells each, so 3 rounded parts have 21 cells.
    [
      'a full bar when the rounding gives too many cells',
      tokens(66_668, 66_666, 66_666),
      22,
      '█'.repeat(6) + '▓'.repeat(7) + '▒'.repeat(7),
    ],
    // The parts have 7.4, 7.4, and 6.2 cells, so 3 rounded parts have 20 cells.
    [
      'a full bar when the rounding gives too few cells',
      tokens(70_600, 70_400, 59_000),
      23,
      '█'.repeat(8) + '▓'.repeat(7) + '▒'.repeat(6),
    ],
    [
      'fewer cells for the new input when it is the largest part',
      tokens(100, 199_800, 100),
      22,
      `█${'▓'.repeat(18)}▒`,
    ],
    // 1 cell for each small part and 20 rounded cells for the largest part have 22 cells.
    [
      'no more cells than the body has below the limit',
      tokens(100, 199_700, 100),
      22,
      `█${'▓'.repeat(18)}▒`,
    ],
    ['a full bar above the limit', tokens(300_000, 100_000, 0), 22, '█'.repeat(15) + '▓'.repeat(5)],
  ])('draws %s', async (_case, used, width, bar) => {
    const screen = await open({ messages: () => [reply(used)], width });
    expect((await screen.frame())[2]).toBe(`  ${bar}`);
    screen.destroy();
  });

  test('shows a row for a part with 0 tokens', async () => {
    const screen = await open({ messages: () => [reply(tokens(0, 100_000, 0))] });
    expect((await screen.frame()).slice(3)).toEqual([
      '  █ from the cache                  0',
      '  ▓ new input                    100k',
      '  ▒ last reply                      0',
    ]);
    screen.destroy();
  });

  test('continues the percentage above 100', async () => {
    const screen = await open({ messages: () => [reply(tokens(214_000, 0, 0))] });
    expect((await screen.frame())[0]).toBe('▼ Context:          214k / 200k  107%');
    screen.destroy();
  });

  test.each([
    [940, '940'],
    [999, '999'],
    [1000, '1k'],
    [1100, '1.1k'],
    [18_400, '18.4k'],
    [99_960, '100k'],
    [124_000, '124k'],
    [999_499, '999k'],
    [999_500, '1M'],
    [1_000_000, '1M'],
    [1_200_000, '1.2M'],
    [123_400_000, '123M'],
  ])('shows %i tokens as %s', async (used, text) => {
    const screen = await open({ messages: () => [reply(tokens(0, used, 0))] });
    expect((await screen.frame())[4]).toBe(`  ▓ new input${text.padStart(24)}`);
    screen.destroy();
  });

  test('shows 0 and an empty bar before the first reply', async () => {
    const screen = await open({
      messages: () => [user()],
      selectedModel,
    });
    expect(await screen.frame()).toEqual([
      '▼ Context:               0 / 200k  0%',
      '',
      `  ${'░'.repeat(35)}`,
    ]);
    screen.destroy();
  });

  test('uses the limit of the selected model before the first reply, and then the limit of the model of the reply', async () => {
    const [selected, setSelected] = createSignal('opus');
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([]);
    const screen = await open({
      messages,
      models: () => [model(200_000), model(1_000_000, 'sonnet')],
      selectedModel: () => ({ providerID: 'anthropic', modelID: selected() }),
    });
    const values = async (): Promise<string | undefined> =>
      (await screen.frame())[0]?.replace(/^▼ Context: +/, '');
    expect(await values()).toBe('0 / 200k  0%');
    setSelected('sonnet');
    expect(await values()).toBe('0 / 1M  0%');
    setMessages([reply(EXAMPLE)]);
    expect(await values()).toBe('124k / 200k  62%');
    setSelected('opus');
    setSelected('sonnet');
    expect(await values()).toBe('124k / 200k  62%');
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<Model> | undefined]>([
    ['a model that is not in the list', [model(200_000, 'sonnet')]],
    ['a limit of 0', [model(0)]],
    ['a list that is not there', undefined],
  ])('shows no limit known for %s', async (_case, models) => {
    const screen = await open({ models: () => models });
    expect(await screen.frame()).toEqual([
      '▼ Context:                       124k',
      '',
      '  no limit known',
      '  █ from the cache               109k',
      '  ▓ new input                   11.3k',
      '  ▒ last reply                   3.5k',
    ]);
    expect([screen.fg(0, 33), screen.fg(2, 2)]).toEqual([theme.text.muted, theme.text.muted]);
    screen.destroy();
  });

  test('shows only no limit known before the first reply with no known limit', async () => {
    const screen = await open({ messages: () => [], models: () => [] });
    expect(await screen.frame()).toEqual([
      '▼ Context:                          0',
      '',
      '  no limit known',
    ]);
    screen.destroy();
  });

  test('asks for the model list of the session folder and shows the limit when the list arrives', async () => {
    const [models, setModels] = createSignal<ReadonlyArray<Model>>();
    const arrives = Promise.withResolvers<undefined>();
    const asked: Array<string> = [];
    const screen = await open({
      models,
      syncModels: async ({ directory }) => {
        asked.push(directory);
        await arrives.promise;
        setModels([model(200_000)]);
      },
    });
    expect((await screen.frame())[2]).toBe('  no limit known');
    arrives.resolve(undefined);
    expect((await screen.frame())[0]).toBe('▼ Context:           124k / 200k  62%');
    expect(asked).toEqual([APP]);
    screen.destroy();
  });

  test('uses the model list of the workspace of the session', async () => {
    const location = { directory: APP, workspaceID: 'wrk_1' };
    const [models, setModels] = createSignal<ReadonlyArray<Model>>();
    const asked: Array<unknown> = [];
    const fake = fakeHost({
      workspaces: () => ({ ses_1: 'wrk_1' }),
      messages: () => ({ ses_1: [reply(EXAMPLE)] }),
      models: () => ({ [APP]: [model(1_000_000)], [locationKey(location)]: models() }),
      syncModels: (asks) => {
        asked.push(asks);
        setModels([model(200_000)]);
        return Promise.resolve();
      },
    });
    const screen = belowHeader(await openSidebar(fake, fakeGit().git, { width: 37 }));
    expect((await screen.frame())[0]).toBe('▼ Context:           124k / 200k  62%');
    expect(asked).toEqual([location]);
    screen.destroy();
  });

  test('does not ask for a model list that is there', async () => {
    const asked: Array<string> = [];
    const screen = await open({
      syncModels: ({ directory }) => {
        asked.push(directory);
        return Promise.resolve();
      },
    });
    await screen.frame();
    expect(asked).toEqual([]);
    screen.destroy();
  });

  test('shows no limit known after the request for the model list fails', async () => {
    const asked: Array<string> = [];
    const screen = await open({
      models: () => undefined,
      syncModels: ({ directory }) => {
        asked.push(directory);
        return Promise.reject(new Error('503'));
      },
    });
    await screen.frame();
    expect((await screen.frame())[2]).toBe('  no limit known');
    expect(asked).toEqual([APP]);
    screen.destroy();
  });

  test.each([
    ['anthropic', '124k / 200k  62%'],
    ['proxy', '124k / 1M  12%'],
  ])(
    'uses the limit of the provider %s for 2 models with the same id',
    async (provider, values) => {
      const models = [model(200_000), model(1_000_000, 'opus', 'proxy')];
      const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([]);
      const screen = await open({
        messages,
        models: () => models,
        selectedModel: () => ({ providerID: provider, modelID: 'opus' }),
      });
      const limit = values.split(' / ')[1]?.split(' ')[0];
      expect((await screen.frame())[0]?.endsWith(` 0 / ${limit}  0%`)).toBe(true);
      setMessages([reply(EXAMPLE, 'opus', provider)]);
      expect((await screen.frame())[0]?.endsWith(` ${values}`)).toBe(true);
      screen.destroy();
    },
  );

  test('keeps the values while a reply runs, and shows the values of the new reply after it', async () => {
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([reply(EXAMPLE)]);
    const screen = await open({ messages });
    const before = await screen.frame();
    setMessages([reply(EXAMPLE), reply(undefined, 'sonnet')]);
    expect(await screen.frame()).toEqual(before);
    setMessages([reply(EXAMPLE), reply(tokens(180_000, 0, 0))]);
    expect((await screen.frame())[0]).toBe('▼ Context:           180k / 200k  90%');
    screen.destroy();
  });

  test('keeps the values with no mark while a reply runs after the end of the previous turn', async () => {
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([
      reply(EXAMPLE),
      idle,
    ]);
    const screen = await open({ messages });
    const before = await screen.frame();
    expect(before[0]).toBe('▼ Context:           124k / 200k  62%');
    setMessages((all) => [...all, user(), reply()]);
    expect(await screen.frame()).toEqual(before);
    screen.destroy();
  });

  test('shows compacted and an empty bar after a compaction, and the values of the next reply', async () => {
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([
      reply(EXAMPLE),
      compaction('completed'),
    ]);
    const screen = await open({
      messages,
      selectedModel,
    });
    const compacted = ['▼ Context:                  compacted', '', `  ${'░'.repeat(35)}`];
    expect(await screen.frame()).toEqual(compacted);
    expect([screen.fg(0, 28), screen.fg(2, 2)]).toEqual([theme.text.muted, theme.text.faint]);
    setMessages((all) => [...all, user(), reply()]);
    expect(await screen.frame()).toEqual(compacted);
    setMessages((all) => [...all.slice(0, -1), reply(tokens(0, 20_000, 0))]);
    expect((await screen.frame())[0]).toBe('▼ Context:            20k / 200k  10%');
    screen.destroy();
  });

  test.each(['running', 'failed'] as const)(
    'keeps the values with a %s compaction',
    async (status) => {
      const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([reply(EXAMPLE)]);
      const screen = await open({ messages });
      const before = await screen.frame();
      setMessages((all) => [...all, compaction(status)]);
      expect(await screen.frame()).toEqual(before);
      screen.destroy();
    },
  );

  test('shows only no limit known after a compaction with no known limit', async () => {
    const screen = await open({
      messages: () => [reply(EXAMPLE), compaction('completed')],
      models: () => [],
    });
    expect(await screen.frame()).toEqual([
      '▼ Context:                  compacted',
      '',
      '  no limit known',
    ]);
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<SessionMessage>]>([
    ['an interrupted reply', interrupted],
    ['a failed reply with no tokens', [failedReply]],
  ])('marks the values as old after %s, until the next reply with tokens', async (_case, ended) => {
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>([reply(EXAMPLE)]);
    const screen = await open({ messages });
    const before = await screen.frame();
    setMessages((all) => [...all, user(), ...ended]);
    const old = ['▼ Context:         ~124k / 200k  ~62%', ...before.slice(1)];
    expect(await screen.frame()).toEqual(old);
    expect([19, 33, 34].map((column) => screen.fg(0, column))).toEqual([
      theme.text.muted,
      theme.text.feedback.warning.base,
      theme.text.feedback.warning.base,
    ]);
    setMessages((all) => [...all, user(), reply()]);
    expect(await screen.frame()).toEqual(old);
    setMessages((all) => [...all.slice(0, -1), reply(EXAMPLE)]);
    expect(await screen.frame()).toEqual(before);
    screen.destroy();
  });

  test('shows the values of a failed reply with tokens as correct values', async () => {
    const screen = await open({
      messages: () => [reply(EXAMPLE), reply(tokens(180_000, 0, 0)), idle],
    });
    expect((await screen.frame())[0]).toBe('▼ Context:           180k / 200k  90%');
    screen.destroy();
  });

  test.each([
    ['the state before the first reply', [], '0 / 200k  0%'],
    ['compacted', [reply(EXAMPLE), compaction('completed')], 'compacted'],
  ])('shows %s after an interrupted first reply', async (_case, before, values) => {
    const screen = await open({
      messages: () => [...before, user(), ...interrupted],
      selectedModel,
    });
    expect(await screen.frame()).toEqual([
      `▼ Context:${values.padStart(27)}`,
      '',
      `  ${'░'.repeat(35)}`,
    ]);
    screen.destroy();
  });

  test('marks the total as old after an interrupted reply with no known limit', async () => {
    const screen = await open({
      messages: () => [reply(tokens(0, 18_400, 0)), ...interrupted],
      models: () => [],
    });
    expect((await screen.frame())[0]).toBe('▼ Context:                     ~18.4k');
    screen.destroy();
  });

  test.each<[string, ReadonlyArray<SessionMessage>, string]>([
    ['a reply', [reply(tokens(180_000, 0, 0))], '180k / 200k  90%'],
    ['an interrupted reply', interrupted, '~124k / 200k  ~62%'],
    ['a compaction', [compaction('completed')], 'compacted'],
  ])(
    'shows the values from before a revert of %s, and the previous values after the cancel',
    async (_case, reverted, previous) => {
      const [revert, setRevert] = createSignal<string>();
      const screen = await open({
        messages: () => [user('msg_1'), reply(EXAMPLE), user('msg_2'), ...reverted],
        revert,
        selectedModel,
      });
      const values = async (): Promise<string | undefined> =>
        (await screen.frame())[0]?.replace(/^▼ Context: +/, '');
      expect(await values()).toBe(previous);
      setRevert('msg_2');
      expect(await values()).toBe('124k / 200k  62%');
      setRevert('msg_1');
      expect(await values()).toBe('0 / 200k  0%');
      setRevert(undefined);
      expect(await values()).toBe(previous);
      screen.destroy();
    },
  );

  // After a resume, opencode holds only the newest messages.
  test('shows 0 for a revert to a message that opencode does not hold', async () => {
    const screen = await open({
      messages: () => [user('msg_2'), reply(EXAMPLE)],
      revert: () => 'msg_1',
      selectedModel,
    });
    expect((await screen.frame())[0]).toBe('▼ Context:               0 / 200k  0%');
    screen.destroy();
  });

  test('shows the values of the new session after a change of the session tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const fake = fakeHost({
      sessions: () => ({ ses_1: APP, ses_2: '/srv/site' }),
      messages: () => ({ ses_1: [reply(EXAMPLE)], ses_2: [reply(tokens(500, 0, 0))] }),
      models: () => ({ [APP]: [model(200_000)], '/srv/site': [model(1000)] }),
    });
    const screen = belowHeader(await openSidebar(fake, fakeGit().git, { sessionID, width: 37 }));
    expect((await screen.frame())[0]).toBe('▼ Context:           124k / 200k  62%');
    setSessionID('ses_2');
    expect((await screen.frame())[0]).toBe('▼ Context:              500 / 1k  50%');
    screen.destroy();
  });

  test.each(['replace', 'append'])(
    'shows expanded and first below the Header with sidebarMode %o',
    async (sidebarMode) => {
      const fake = fakeHost({ options: { sidebarMode } });
      const screen = await openSidebar(fake, fakeGit().git, { width: 37 });
      expect(await screen.frame()).toEqual([
        APP,
        '',
        '═'.repeat(37),
        '',
        '▼ Context:                          0',
        '',
        '  no limit known',
      ]);
      screen.destroy();
    },
  );
});
