import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import type { Internal } from '../src/external/contract.ts';
import type { Host } from '../src/host.ts';
import { loadCopy } from './author-copy.tsx';
import { fakeGit } from './fake-git.ts';
import { fakeHost, findClaim } from './fake-host.ts';
import { BUILTIN_IDS } from './open-settings.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';
import { addEntry, registry } from './registry-entries.ts';
import { dialogTheme, drawFrame, theme } from './render.ts';

type HostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

const ID = 'acme.weather';

// An External Sidebar plugin with one row of text.
const weather = (text = 'Oslo', fields: object = {}): object => ({
  id: ID,
  title: 'Weather',
  create: () => ({ render: (): JSX.Element => <text>{text}</text> }),
  ...fields,
});

// An External Sidebar plugin with a list that a click opens. The list closes when the Sidebar creates the content again.
const builds = (): object => ({
  id: 'acme.builds',
  title: 'Builds',
  create: () => {
    const [isOpen, setOpen] = createSignal(false);
    return {
      render: (): JSX.Element => (
        <text onMouseDown={() => setOpen(true)}>{isOpen() ? 'open' : 'closed'}</text>
      ),
    };
  },
});

type Opened = Screen & {
  readonly fake: ReturnType<typeof fakeHost>;
  // The rows of the Sidebar below the Header, with no blank row and no rule.
  readonly rows: () => Promise<ReadonlyArray<string>>;
  // Clicks on the row with the text.
  readonly clickOn: (text: string) => Promise<void>;
};

// Starts the Plugin and draws the Sidebar. Only `Todo` of the Built-in Sidebar plugins is on.
async function open(input: HostInput = {}, theme?: Host['theme']): Promise<Opened> {
  const off = BUILTIN_IDS.filter((id) => id !== 'todo');
  const made = fakeHost({
    ...input,
    settings: {
      ...Object.fromEntries(off.map((id) => [`plugins.${id}.enabled`, false])),
      ...input.settings,
    },
  });
  const fake = theme === undefined ? made : { ...made, host: { ...made.host, theme } };
  const screen = await openSidebar(fake, fakeGit().git);
  onTestFinished(() => {
    screen.release();
    screen.destroy();
  });
  return {
    ...screen,
    fake,
    clickOn: async (text) => {
      const row = (await screen.frame()).findIndex((line) => line.includes(text));
      await screen.click(3, row);
    },
    rows: async () =>
      (await screen.frame()).slice(4).filter((row) => row !== '' && !row.startsWith('─')),
  };
}

const warning = (message: string): object => ({
  variant: 'warning',
  title: 'opencode-status-sidebar',
  message,
});

const TODO = ['▼ Todo:', '  no tasks yet'];

describe('an External Sidebar plugin', () => {
  test('draws at the end when its entry is there before the start', async () => {
    addEntry(weather());
    const { rows, fake } = await open();
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Oslo']);
    expect(fake.toasts).toEqual([]);
  });

  test('draws when its entry arrives after the start', async () => {
    const { rows } = await open();
    expect(await rows()).toEqual(TODO);
    addEntry(weather());
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Oslo']);
  });
});

describe('a change of the entries', () => {
  test('removes the rows of an entry that goes away and keeps the open lists of the others', async () => {
    const remove = addEntry(weather());
    addEntry(builds());
    const { rows, clickOn } = await open();
    await clickOn('closed');
    remove();
    expect(await rows()).toEqual([...TODO, '▼ Builds:', '  open']);
  });

  test('keeps the open lists after a move and after the arrival of a different entry', async () => {
    addEntry(builds());
    const { rows, clickOn, fake } = await open();
    await clickOn('closed');
    addEntry(weather());
    await fake.saveSettings({ order: ['acme.weather', 'acme.builds', 'todo'] });
    expect(await rows()).toEqual(['▼ Weather:', '  Oslo', '▼ Builds:', '  open', ...TODO]);
  });

  test.each([
    ['after the end of the old one', true],
    ['before the end of the old one', false],
  ])('draws the new content of a hot reload %s', async (_case, first) => {
    const remove = addEntry(weather('Oslo'));
    const { rows } = await open();
    expect(await rows()).toContain('  Oslo');
    if (first) {
      remove();
    }
    addEntry(weather('Lima', { title: 'Weather 2' }));
    if (!first) {
      remove();
    }
    expect(await rows()).toEqual([...TODO, '▼ Weather 2:', '  Lima']);
  });

  test.each(['last', 'expanded'])(
    'keeps the fold state of a click after a hot reload with the start state %s',
    async (startState) => {
      const remove = addEntry(weather());
      const { rows, clickOn } = await open({ options: { plugins: { [ID]: { startState } } } });
      await clickOn('Weather');
      expect(await rows()).toEqual([...TODO, '▶\uFE0E Weather:']);
      remove();
      addEntry(weather('Lima'));
      expect(await rows()).toEqual([...TODO, '▶\uFE0E Weather:']);
      await clickOn('Weather');
      expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Lima']);
    },
  );

  test('removes the clicks when the start state of a late entry changes', async () => {
    const { rows, clickOn, fake } = await open({
      options: { plugins: { [ID]: { startState: 'expanded' } } },
    });
    addEntry(weather());
    await clickOn('Weather');
    await clickOn('Weather');
    expect(await rows()).toContain('▼ Weather:');
    await fake.saveSettings({ [`plugins.${ID}.startState`]: 'folded' });
    expect(await rows()).toContain('▶\uFE0E Weather:');
  });

  test('draws the newest of 2 equal ids, and the older one after the end of the newest', async () => {
    addEntry(weather('Oslo'));
    const { rows, fake } = await open();
    const remove = addEntry(weather('Lima'));
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Lima']);
    expect(fake.toasts).toEqual([
      warning('2 Sidebar plugins have the id "acme.weather". The newest one shows.'),
    ]);
    remove();
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Oslo']);
    expect(fake.toasts).toHaveLength(1);
  });
});

const unit = { label: 'Unit', help: 'The unit.', values: ['c', 'f'], default: 'c', expected: '' };

describe('an entry that this Plugin cannot draw', () => {
  test.each<[string, unknown, string]>([
    ['no plugin', undefined, '"unknown id" has an incorrect "id".'],
    ['no id', { title: 'Weather' }, '"Weather" has an incorrect "id".'],
    ['an id with no dot', weather('', { id: 'weather' }), '"weather" has an incorrect "id".'],
    ['an id of opencode', weather('', { id: 'opencode.x' }), '"opencode.x" has an incorrect "id".'],
    ['a capital letter', weather('', { id: 'acme.Sun' }), '"acme.Sun" has an incorrect "id".'],
    ['an empty part', weather('', { id: 'acme..sun' }), '"acme..sun" has an incorrect "id".'],
    ['no title', weather('', { title: undefined }), `"${ID}" has an incorrect "title".`],
    ['an empty title', weather('', { title: ' ' }), `"${ID}" has an incorrect "title".`],
    ['a list of settings', weather('', { settings: [] }), `"${ID}" has an incorrect "settings".`],
    ['no create', weather('', { create: undefined }), `"${ID}" has an incorrect "create".`],
    ...['startState', 'enabled', 'Unit', 'my.unit', 'my-unit', '1st'].map(
      (name): [string, unknown, string] => [
        `the setting ${name}`,
        weather('', { settings: { [name]: unit } }),
        `"${ID}" has an incorrect "settings.${name}".`,
      ],
    ),
    ...[
      true,
      { ...unit, label: undefined },
      { ...unit, help: 1 },
      { ...unit, expected: undefined },
      { ...unit, values: undefined },
      { ...unit, values: [{}], default: undefined },
      { ...unit, default: 'k' },
    ].map((setting): [string, unknown, string] => [
      `the declaration ${JSON.stringify(setting)}`,
      weather('', { settings: { unit: setting } }),
      `"${ID}" has an incorrect "settings.unit".`,
    ]),
  ])('has %s: a toast names the field, and the others draw', async (_case, plugin, message) => {
    addEntry(plugin);
    addEntry(builds());
    const { rows, fake } = await open();
    expect(await rows()).toEqual([...TODO, '▼ Builds:', '  closed']);
    expect(fake.toasts).toEqual([warning(message)]);
  });

  test('accepts each part of an id with digits and hyphens', async () => {
    addEntry(weather('Oslo', { id: 'acme-2.weather.now-1' }));
    const { rows, fake } = await open();
    expect(await rows()).toContain('  Oslo');
    expect(fake.toasts).toEqual([]);
  });

  test.each([
    [2, '"acme.weather" needs a newer opencode-status-sidebar. Update opencode-status-sidebar.'],
    [
      0,
      '"acme.weather" is too old for this opencode-status-sidebar. Update the Plugin that adds "acme.weather".',
    ],
  ])(
    'has the contract version %i: only a toast for the version shows',
    async (version, message) => {
      const { rows, fake } = await open();
      addEntry(weather('Oslo', { create: undefined }), version);
      expect(await rows()).toEqual(TODO);
      expect(fake.toasts).toEqual([warning(message)]);
    },
  );

  test('does not replace a correct entry with the same id', async () => {
    addEntry(weather());
    const { rows, fake } = await open();
    addEntry(weather('Lima', { create: 'Lima' }));
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Oslo']);
    expect(fake.toasts).toEqual([warning('"acme.weather" has an incorrect "create".')]);
  });

  test.each([
    ['an incorrect entry', [weather('', { title: 1 })]],
    ['2 equal ids', [weather(), weather()]],
  ])('shows 1 toast for %s, also after a change of a different entry', async (_case, plugins) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    for (const plugin of plugins) {
      addEntry(plugin);
    }
    const { fake } = await open();
    addEntry(builds())();
    vi.advanceTimersByTime(10_000);
    expect(fake.toasts).toHaveLength(1);
  });
});

// `create` draws a moving mark in the body and a tally in the folded title row.
const addWithCopy = async (title = 'Weather'): Promise<void> => {
  const { Inside, ListRow, Tally } = await loadCopy();
  addEntry(
    weather('', {
      title,
      create: ({ internal }: { readonly internal: Internal }) => ({
        render: (): JSX.Element => (
          <Inside internal={internal}>
            <ListRow mark="in-progress" name="Oslo" detail="3C" />
          </Inside>
        ),
        summary: (): JSX.Element => (
          <Inside internal={internal}>
            <Tally
              items={[
                { mark: 'done', count: 12 },
                { mark: 'waiting', count: 34 },
              ]}
              short={['short']}
            />
          </Inside>
        ),
      }),
    }),
  );
};
const rowOf = async ({ frame }: Opened, text: string): Promise<number> =>
  (await frame()).findIndex((row) => row.includes(text));

describe('an External Sidebar plugin with its own copy of the shared parts', () => {
  test('does not see the contexts of the Sidebar', async () => {
    const { ListRow } = await loadCopy();
    addEntry(
      weather('', {
        create: () => ({ render: (): JSX.Element => <ListRow mark="done" name="Oslo" /> }),
      }),
    );
    const { rows } = await open();
    expect(await rows()).toContain('  Error: A shared part must be');
  });

  test('draws in the new colors after a change of the theme', async () => {
    const [current, setCurrent] = createSignal(theme);
    await addWithCopy();
    const opened = await open(
      {},
      {
        get text() {
          return current().text;
        },
        get hue() {
          return current().hue;
        },
        get border() {
          return current().border;
        },
        surface: () => dialogTheme,
      },
    );
    const row = await rowOf(opened, 'Oslo');
    expect(opened.fg(row, 5)).toEqual(theme.text.base);
    setCurrent(dialogTheme);
    await opened.frame();
    expect(opened.fg(row, 5)).toEqual(dialogTheme.text.base);
  });

  test('moves its mark with the clock of the Sidebar', async () => {
    await addWithCopy();
    const opened = await open();
    expect(await opened.rows()).toContain('  \u{F0A9E}  Oslo                   3C');
    await opened.advance(100);
    expect(await opened.rows()).toContain('  \u{F0A9F}  Oslo                   3C');
  });

  test('stops its mark with the animations of opencode off', async () => {
    await addWithCopy();
    const opened = await open({
      commands: () => [
        { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
      ],
    });
    expect(await opened.rows()).toContain('  \u{F0AA3}  Oslo                   3C');
    expect(await opened.advance(300)).toBe(0);
  });

  test.each([
    ['Weather', '▶\uFE0E Weather:        \u{F0133}  12  \u{F0130}  34'],
    ['Weather in the north', '▶\uFE0E Weather in the north:  short'],
  ])('draws the tally that fits next to the title %s', async (title, row) => {
    await addWithCopy(title);
    const { rows } = await open({ options: { plugins: { [ID]: { startState: 'folded' } } } });
    expect(await rows()).toEqual([...TODO, row]);
  });
});

describe('the input of create', () => {
  test('has the session, the settings, and no internal data of this Plugin', async () => {
    const keys: Array<ReadonlyArray<string>> = [];
    type Input = {
      readonly sessionID: () => string;
      readonly settings: { readonly unit: () => string };
    };
    addEntry(
      weather('', {
        settings: { unit },
        create: (input: Input) => {
          keys.push(Object.keys(input).toSorted());
          return {
            render: (): JSX.Element => (
              <text>
                {input.sessionID()} {input.settings.unit()}
              </text>
            ),
          };
        },
      }),
    );
    const { rows, fake } = await open({ options: { plugins: { [ID]: { unit: 'f' } } } });
    expect(await rows()).toContain('  ses_1 f');
    await fake.saveSettings({ [`plugins.${ID}.unit`]: 'c' });
    expect(await rows()).toContain('  ses_1 c');
    expect(keys).toEqual([['internal', 'sessionID', 'settings']]);
  });
});

const fail = (): never => {
  throw new Error('no data');
};
const drawOslo = (): JSX.Element => <text>Oslo</text>;

describe('an error of an External Sidebar plugin', () => {
  test.each([
    ['create', fail],
    ['render', () => ({ render: fail })],
    ['count', () => ({ render: drawOslo, count: fail })],
  ])('in %s shows in its body', async (_case, create) => {
    addEntry(weather('', { create }));
    addEntry(builds());
    const { rows } = await open();
    expect(await rows()).toEqual([
      ...TODO,
      '▼ Weather:',
      '  Error: no data',
      '▼ Builds:',
      '  closed',
    ]);
  });

  test('in summary shows in the title row and in the body', async () => {
    addEntry(weather('', { create: () => ({ render: drawOslo, summary: fail }) }));
    const { rows, clickOn } = await open();
    await clickOn('Weather');
    expect(await rows()).toEqual([...TODO, `▶\uFE0E Weather:${'Error'.padStart(20)}`]);
    await clickOn('Weather');
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Error: no data']);
  });
});

describe('the setting sidebar', () => {
  test('draws the entry again after off and on', async () => {
    addEntry(weather());
    const { rows, fake } = await open();
    await fake.saveSettings({ sidebar: false });
    expect(await rows()).toEqual([]);
    const old = fake.claims.length;
    await fake.saveSettings({ sidebar: undefined });
    const content = findClaim(fake.claims.slice(old), 'sidebar.content');
    const frame = await drawFrame((): JSX.Element => content.render({ sessionID: 'ses_1' }), {
      width: 30,
      height: 20,
    });
    expect(frame).toContain('▼ Weather:');
    expect(frame).toContain('  Oslo');
  });

  test('shows a warning for an entry also while it is off', async () => {
    const { fake } = await open({ options: { sidebar: false } });
    addEntry(weather('', { title: 1 }));
    expect(fake.toasts).toEqual([warning('"acme.weather" has an incorrect "title".')]);
  });
});

describe('an incorrect option', () => {
  const options = {
    order: ['acme.gone'],
    plugins: { [ID]: { unit: 'k' }, 'acme.gone': { unit: 1 } },
  };

  test('gives 1 toast when the entry arrives, and no second toast after a hot reload', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const setting = { ...unit, expected: '"c" or "f"' };
    const { fake } = await open({ options });
    vi.advanceTimersByTime(10_000);
    expect(fake.toasts).toEqual([]);
    const remove = addEntry(weather('', { settings: { unit: setting } }));
    remove();
    addEntry(weather('', { settings: { unit: setting } }));
    vi.advanceTimersByTime(10_000);
    expect(fake.toasts).toEqual([
      warning(
        '"plugins.acme.weather.unit" must be "c" or "f". The Plugin ignores this value in cli.json.',
      ),
    ]);
  });
});

describe('the registry', () => {
  test('tells that this Plugin runs, and keeps the entries after its end', async () => {
    addEntry(weather());
    expect(registry()).toMatchObject({ running: false, checked: false });
    const { release } = await open();
    expect(registry()).toMatchObject({ running: true, checked: true });
    release();
    expect(registry()).toMatchObject({ running: false, checked: true });
    expect(registry().entries).toHaveLength(1);
    expect(registry().listeners.size).toBe(0);
  });
});
