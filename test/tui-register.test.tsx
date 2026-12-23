import { usePlugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createRoot, createSignal, onCleanup } from 'solid-js';
import { describe, expect, expectTypeOf, test, vi } from 'vitest';
import { registerSidebarPlugin } from '../src/external/register.tsx';
import { useTheme } from '../src/parts/context.ts';
import { ListRow } from '../src/parts/list-row.tsx';
import { Mark } from '../src/parts/mark.tsx';
import { Tally } from '../src/parts/tally.tsx';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import type { RowLimit } from '../src/settings/row-limit.ts';
import { rowLimitSetting } from '../src/settings/row-limit.ts';
import { choiceSetting, toggleSetting } from '../src/settings/setting.ts';
import { authorContext } from './author-context.ts';
import type { Copy } from './author-copy.tsx';
import { loadCopy } from './author-copy.tsx';
import { openExternal, TODO, warning } from './open-external.ts';
import { registry } from './registry-entries.ts';
import { dialogTheme, theme } from './render.ts';

const ID = 'acme.weather';

const weather = (text = 'Oslo'): SidebarPlugin => ({
  id: ID,
  title: 'Weather',
  create: () => ({ render: (): JSX.Element => <text>{text}</text> }),
});

const WEATHER = ['▼ Weather:', '  Oslo'];

describe('registerSidebarPlugin', () => {
  test('shows the rows when the call comes before the start of this Plugin', async () => {
    registerSidebarPlugin(authorContext().context, weather());
    const { rows, fake } = await openExternal();
    expect(await rows()).toEqual([...TODO, ...WEATHER]);
    expect(fake.toasts).toEqual([]);
  });

  test('shows the rows when the call comes after the start of this Plugin', async () => {
    const { rows } = await openExternal();
    registerSidebarPlugin(authorContext().context, weather());
    expect(await rows()).toEqual([...TODO, ...WEATHER]);
  });

  test('shows 2 External Sidebar plugins after 2 calls from one Plugin', async () => {
    const { context } = authorContext();
    registerSidebarPlugin(context, weather());
    registerSidebarPlugin(context, { ...weather('green'), id: 'acme.builds', title: 'Builds' });
    const { rows } = await openExternal();
    expect(await rows()).toEqual([...TODO, ...WEATHER, '▼ Builds:', '  green']);
  });

  test('gives a function that removes the entry, and a second call does nothing', async () => {
    const remove = registerSidebarPlugin(authorContext().context, weather());
    const { rows } = await openExternal();
    expect(await rows()).toEqual([...TODO, ...WEATHER]);
    const listener = vi.fn<() => void>();
    registry().listeners.add(listener);
    remove();
    expect(await rows()).toEqual(TODO);
    expect(listener).toHaveBeenCalledTimes(1);
    remove();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('removes all entries of a Plugin when its keymap layers end', async () => {
    const { context, end } = authorContext();
    registerSidebarPlugin(context, weather());
    registerSidebarPlugin(context, { ...weather(), id: 'acme.builds', title: 'Builds' });
    registerSidebarPlugin(authorContext().context, { ...weather(), id: 'other.x', title: 'Other' });
    const { rows } = await openExternal();
    end();
    expect(await rows()).toEqual([...TODO, '▼ Other:', '  Oslo']);
  });

  test('works in a Solid owner of the author, and the entry stays after the end of that owner', async () => {
    const { context, end } = authorContext();
    createRoot((stop) => {
      registerSidebarPlugin(context, weather());
      stop();
    });
    const { rows } = await openExternal();
    expect(await rows()).toEqual([...TODO, ...WEATHER]);
    end();
    expect(await rows()).toEqual(TODO);
  });
});

const drawOslo = (): JSX.Element => <text>Oslo</text>;
const nameOfPlugin = (): string =>
  // This is Solid and not React, so a function that is not a component can read a context.
  // oxlint-disable-next-line react-hooks/rules-of-hooks
  String(usePlugin().options['name']);

// Each function of the content shows the name of the Plugin Context that it has.
const addNamed = (name: string, id: string): void => {
  registerSidebarPlugin(authorContext(name).context, {
    id,
    title: name,
    create: () => {
      const created = nameOfPlugin();
      return {
        render: (): JSX.Element => (
          <text>
            {created} {nameOfPlugin()}
          </text>
        ),
        count: (): JSX.Element => `count ${nameOfPlugin()}`,
        summary: (): JSX.Element => `summary ${nameOfPlugin()}`,
      };
    },
  });
};

describe('the content of a registered External Sidebar plugin', () => {
  test('gets the Plugin Context of its author from usePlugin in each function', async () => {
    addNamed('Ann', 'ann.x');
    addNamed('Bob', 'bob.x');
    const { rows, clickOn } = await openExternal();
    expect(await rows()).toEqual([
      ...TODO,
      `▼ Ann:${'count Ann'.padStart(24)}`,
      '  Ann Ann',
      `▼ Bob:${'count Bob'.padStart(24)}`,
      '  Bob Bob',
    ]);
    await clickOn('Bob:');
    expect((await rows()).at(-1)).toBe(`▶\uFE0E Bob:${'summary Bob'.padStart(24)}`);
  });

  test('gets the session and its settings, and no internal field', async () => {
    const inputs: Array<ReadonlyArray<string>> = [];
    registerSidebarPlugin(authorContext().context, {
      id: ID,
      title: 'Weather',
      settings: {
        wind: toggleSetting({ label: 'Wind', help: 'Shows the wind.', default: true }),
        unit: choiceSetting({ label: 'Unit', help: 'The unit.', values: ['c', 'f'], default: 'c' }),
        rowLimit: rowLimitSetting(),
      },
      create: (input) => {
        inputs.push(Object.keys(input).toSorted());
        const { sessionID, settings } = input;
        expectTypeOf<keyof typeof input>().toEqualTypeOf<'sessionID' | 'settings'>();
        expectTypeOf(settings).toEqualTypeOf<{
          readonly wind: () => boolean;
          readonly unit: () => 'c' | 'f';
          readonly rowLimit: () => RowLimit;
        }>();
        return {
          render: (): JSX.Element => (
            <text>
              {sessionID()} {String(settings.wind())} {settings.unit()} {settings.rowLimit()}
            </text>
          ),
        };
      },
    });
    const { rows, fake } = await openExternal({ options: { plugins: { [ID]: { unit: 'f' } } } });
    expect(await rows()).toContain('  ses_1 true f 4');
    await fake.saveSettings({ [`plugins.${ID}.wind`]: false });
    expect(await rows()).toContain('  ses_1 false f 4');
    expect(inputs).toEqual([['sessionID', 'settings']]);
  });

  test('stays when a value that create reads changes, and its cleanup runs at the end', async () => {
    const [city, setCity] = createSignal('Oslo');
    const calls: Array<string> = [];
    const remove = registerSidebarPlugin(authorContext().context, {
      ...weather(),
      create: () => {
        calls.push(`create ${city()}`);
        onCleanup(() => {
          calls.push('cleanup');
        });
        return { render: (): JSX.Element => <text>{city()}</text> };
      },
    });
    const { rows } = await openExternal();
    setCity('Lima');
    expect(await rows()).toContain('  Lima');
    expect(calls).toEqual(['create Oslo']);
    remove();
    expect(calls).toEqual(['create Oslo', 'cleanup']);
  });
});

const fail = (): never => {
  throw new Error('no data');
};

describe('an error of a registered External Sidebar plugin', () => {
  test.each<[string, SidebarPlugin['create']]>([
    ['create', fail],
    ['render', () => ({ render: fail })],
    ['count', () => ({ render: drawOslo, count: fail })],
  ])('in %s shows in its body', async (_case, create) => {
    registerSidebarPlugin(authorContext().context, { ...weather(), create });
    const { rows } = await openExternal();
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Error: no data']);
  });

  test('in summary shows in the title row and in the body', async () => {
    registerSidebarPlugin(authorContext().context, {
      ...weather(),
      create: () => ({ render: drawOslo, summary: fail }),
    });
    const { rows, clickOn } = await openExternal();
    await clickOn('Weather');
    expect(await rows()).toEqual([...TODO, `▶\uFE0E Weather:${'Error'.padStart(20)}`]);
    await clickOn('Weather');
    expect(await rows()).toEqual([...TODO, '▼ Weather:', '  Error: no data']);
  });
});

// An author who writes JavaScript can give each value.
const registerUnchecked = (plugin: unknown): (() => void) =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  registerSidebarPlugin(authorContext().context, plugin as SidebarPlugin);

describe('an incorrect External Sidebar plugin', () => {
  test.each<[string, unknown, string]>([
    ['no value', undefined, '"unknown id" has an incorrect "id".'],
    ['null', null, '"unknown id" has an incorrect "id".'],
    ['an incorrect id', { ...weather(), id: 'weather' }, '"weather" has an incorrect "id".'],
    ['no create', { ...weather(), create: undefined }, `"${ID}" has an incorrect "create".`],
  ])('with %s gives a toast and no error', async (_case, plugin, message) => {
    const { rows, fake } = await openExternal();
    const remove = registerUnchecked(plugin);
    expect(await rows()).toEqual(TODO);
    expect(fake.toasts).toEqual([warning(message)]);
    expect(remove).not.toThrow();
  });
});

const sameCopy = (): Promise<Copy> =>
  Promise.resolve({ registerSidebarPlugin, useTheme, ListRow, Mark, Tally });

// The body has a moving mark, a row, and a text with a color of the theme. The folded title row has a tally.
const addWithParts = async (load: () => Promise<Copy>, title = 'Weather'): Promise<void> => {
  const copy = await load();
  copy.registerSidebarPlugin(authorContext().context, {
    id: ID,
    title,
    create: () => {
      const colors = copy.useTheme();
      return {
        render: (): JSX.Element => (
          <>
            <box flexDirection="row">
              <copy.Mark mark="in-progress" />
              <text fg={colors.hue.accent[500]}>wind</text>
            </box>
            <copy.ListRow mark="done" name="Oslo" detail="3C" />
          </>
        ),
        summary: (): JSX.Element => (
          <copy.Tally
            items={[
              { mark: 'done', count: 12 },
              { mark: 'waiting', count: 34 },
            ]}
            short={['short']}
          />
        ),
      };
    },
  });
};

describe.each([
  ['the shared parts of this Plugin', sameCopy],
  ['its own copy of the shared parts', loadCopy],
])('an External Sidebar plugin with %s', (_case, load) => {
  test('draws in the new colors after a change of the theme', async () => {
    const [current, setCurrent] = createSignal(theme);
    await addWithParts(load);
    const { frame, fg } = await openExternal(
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
    const lines = await frame();
    const wind = lines.findIndex((row) => row.includes('wind'));
    expect(fg(wind, 5)).toEqual(theme.hue.accent[500]);
    expect(fg(wind + 1, 5)).toEqual(theme.text.base);
    const accent = dialogTheme.text.feedback.error.base;
    setCurrent({ ...dialogTheme, hue: { accent: { 500: accent } } });
    await frame();
    expect(fg(wind, 5)).toEqual(accent);
    expect(fg(wind + 1, 5)).toEqual(dialogTheme.text.base);
  });

  test('moves its mark with the clock of the Sidebar', async () => {
    await addWithParts(load);
    const { rows, advance } = await openExternal();
    expect(await rows()).toContain('  \u{F0A9E}  wind');
    await advance(100);
    expect(await rows()).toContain('  \u{F0A9F}  wind');
  });

  test('stops its mark with the animations of opencode off', async () => {
    await addWithParts(load);
    const { rows, advance } = await openExternal({
      commands: () => [
        { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
      ],
    });
    expect(await rows()).toContain('  \u{F0AA3}  wind');
    expect(await advance(300)).toBe(0);
  });

  test.each([
    ['Weather', '▶\uFE0E Weather:        \u{F0133}  12  \u{F0130}  34'],
    ['Weather in the north', '▶\uFE0E Weather in the north:  short'],
  ])('draws the tally that fits next to the title %s', async (title, row) => {
    await addWithParts(load, title);
    const { rows } = await openExternal({
      options: { plugins: { [ID]: { startState: 'folded' } } },
    });
    expect(await rows()).toEqual([...TODO, row]);
  });
});
