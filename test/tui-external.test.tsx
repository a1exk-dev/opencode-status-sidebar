import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { loadCopy } from './author-copy.tsx';
import { findClaim } from './fake-host.ts';
import { openExternal, TODO, warning } from './open-external.ts';
import { addEntry, registry } from './registry-entries.ts';
import { drawFrame } from './render.ts';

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

describe('an External Sidebar plugin', () => {
  test('draws at the end when its entry is there before the start', async () => {
    addEntry(weather());
    const { rows, fake } = await openExternal();
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Oslo']);
    expect(fake.toasts).toEqual([]);
  });

  test('draws when its entry arrives after the start', async () => {
    const { rows } = await openExternal();
    expect(await rows()).toEqual(TODO);
    addEntry(weather());
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Oslo']);
  });
});

describe('a change of the entries', () => {
  test('removes the rows of an entry that goes away and keeps the open lists of the others', async () => {
    const remove = addEntry(weather());
    addEntry(builds());
    const { rows, clickOn } = await openExternal();
    await clickOn('closed');
    remove();
    expect(await rows()).toEqual([...TODO, '▼ Builds:', '  open']);
  });

  test('keeps the open lists after a move and after the arrival of a different entry', async () => {
    addEntry(builds());
    const { rows, clickOn, fake } = await openExternal();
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
    const { rows } = await openExternal();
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
      const { rows, clickOn } = await openExternal({
        options: { plugins: { [ID]: { startState } } },
      });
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
    const { rows, clickOn, fake } = await openExternal({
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
    const { rows, fake } = await openExternal();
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
    const { rows, fake } = await openExternal();
    expect(await rows()).toEqual([...TODO, '▼ Builds:', '  closed']);
    expect(fake.toasts).toEqual([warning(message)]);
  });

  test('accepts each part of an id with digits and hyphens', async () => {
    addEntry(weather('Oslo', { id: 'acme-2.weather.now-1' }));
    const { rows, fake } = await openExternal();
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
      const { rows, fake } = await openExternal();
      addEntry(weather('Oslo', { create: undefined }), version);
      expect(await rows()).toEqual(TODO);
      expect(fake.toasts).toEqual([warning(message)]);
    },
  );

  test('does not replace a correct entry with the same id', async () => {
    addEntry(weather());
    const { rows, fake } = await openExternal();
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
    const { fake } = await openExternal();
    addEntry(builds())();
    vi.advanceTimersByTime(10_000);
    expect(fake.toasts).toHaveLength(1);
  });
});

describe('an entry that does not use the providers of its copy', () => {
  test('does not see the contexts of the Sidebar', async () => {
    const { ListRow } = await loadCopy();
    addEntry(
      weather('', {
        create: () => ({ render: (): JSX.Element => <ListRow mark="done" name="Oslo" /> }),
      }),
    );
    const { rows } = await openExternal();
    expect(await rows()).toContain('  Error: A shared part must be');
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
    const { rows, fake } = await openExternal({ options: { plugins: { [ID]: { unit: 'f' } } } });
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
    const { rows } = await openExternal();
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
    const { rows, clickOn } = await openExternal();
    await clickOn('Weather');
    expect(await rows()).toEqual([...TODO, `▶\uFE0E Weather:${'Error'.padStart(20)}`]);
    await clickOn('Weather');
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Error: no data']);
  });
});

describe('the setting sidebar', () => {
  test('draws the entry again after off and on', async () => {
    addEntry(weather());
    const { rows, fake } = await openExternal();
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
    const { fake } = await openExternal({ options: { sidebar: false } });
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
    const { fake } = await openExternal({ options });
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
    const { release } = await openExternal();
    expect(registry()).toMatchObject({ running: true, checked: true });
    release();
    expect(registry()).toMatchObject({ running: false, checked: true });
    expect(registry().entries).toHaveLength(1);
    expect(registry().listeners.size).toBe(0);
  });
});
