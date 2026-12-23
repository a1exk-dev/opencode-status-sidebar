import type { JSX } from '@opentui/solid';
import { describe, expect, onTestFinished, test } from 'vitest';
import { toggleSetting } from '../src/settings/setting.ts';
import { EYE_OFF, EYE_ON } from './glyphs.ts';
import type { OpenedView } from './open-settings-view.tsx';
import { helpOf, levelsOf, listOf, openSettingsView } from './open-settings-view.tsx';
import { addEntry } from './registry-entries.ts';

const plugin = (id: string, title: string, label = 'Wind'): object => ({
  id,
  title,
  settings: { wind: toggleSetting({ label, help: 'Shows the wind.', default: true }) },
  create: () => ({ render: (): JSX.Element => <text>Oslo</text> }),
});

const weather = (label?: string): object => plugin('acme.weather', 'Weather', label);
const builds = (): object => plugin('acme.builds', 'Builds');

const PLUGINS = 'Status sidebar settings › Plugins';
const PLUGINS_KEYS = ['return'];
// The last row of the level `Plugins`.
const LAST_KEYS = [...PLUGINS_KEYS, 'up'];

// Opens the settings view and presses the keys in sequence.
async function opened(
  keys: ReadonlyArray<string>,
  ...input: Parameters<typeof openSettingsView>
): Promise<OpenedView> {
  const view = await openSettingsView(...input);
  onTestFinished(() => {
    view.release();
    view.destroy();
  });
  for (const key of keys) {
    // Each key needs the result of the key before it.
    await view.press(key);
  }
  return view;
}

describe('an External Sidebar plugin in the settings view', () => {
  test('has a row in the level Plugins, and the help gives its id', async () => {
    addEntry(weather());
    const view = await opened(LAST_KEYS);
    expect((await listOf(view)).at(-1)).toBe(`› ${EYE_ON} Weather last ›`);
    expect(await helpOf(view)).toEqual(['acme.weather. enter opens its settings.']);
  });

  test('has its own settings below its start state', async () => {
    addEntry(weather());
    const view = await opened([...LAST_KEYS, 'return']);
    expect(await levelsOf(view)).toBe(`${PLUGINS} › Weather`);
    expect(await listOf(view)).toEqual(['› Start state ‹ last ›', '› Wind on']);
  });

  test('has a row that the user can select for each of 2 settings with the same label', async () => {
    const wind = toggleSetting({ label: 'Wind', help: 'Shows the wind.', default: true });
    addEntry({ ...weather(), settings: { wind, gusts: wind } });
    const view = await opened([...LAST_KEYS, 'return', 'down', 'down', 'right']);
    expect(await listOf(view)).toEqual(['› Start state last', '› Wind on', '› Wind • ‹ off ›']);
  });
});

describe('an open settings view', () => {
  test('changes the number of the Sidebar plugins when an entry arrives and goes away', async () => {
    const view = await opened([]);
    const remove = addEntry(weather());
    expect((await listOf(view))[0]).toBe('› Sidebar plugins 7/7 ›');
    remove();
    expect((await listOf(view))[0]).toBe('› Sidebar plugins 6/6 ›');
  });

  test('shows a late entry and removes it again, and the selected row stays selected', async () => {
    const view = await opened([...PLUGINS_KEYS, 'down'], {
      options: { order: ['acme.weather'] },
    });
    const before = await listOf(view);
    const remove = addEntry(weather());
    expect((await listOf(view))[0]).toBe(`› ${EYE_ON} Weather last ›`);
    expect(await view.selectedRow()).toBe('Speed');
    await view.press('x');
    expect((await listOf(view))[2]).toBe(`› ${EYE_OFF} Speed • last ›`);
    await view.press('x');
    remove();
    expect(await listOf(view)).toEqual(before);
    expect(await view.selectedRow()).toBe('Speed');
  });

  test('keeps the selected row on the screen when a late entry goes above it', async () => {
    const view = await opened(
      LAST_KEYS,
      { options: { order: ['acme.weather', 'acme.builds'] } },
      { width: 50, height: 18 },
    );
    const remove = addEntry(weather());
    addEntry(builds());
    expect(await view.selectedRow()).toBe('Agents & shells');
    remove();
    expect(await view.selectedRow()).toBe('Agents & shells');
  });

  test('selects a row on the screen when the entry of the selected row goes away', async () => {
    const remove = addEntry(weather());
    const view = await opened(LAST_KEYS, {}, { width: 50, height: 18 });
    remove();
    expect(await view.selectedRow()).toBeDefined();
    await view.press('up');
    await view.press('down');
    expect(await view.selectedRow()).toBeDefined();
  });

  test('goes back to the level Plugins when the entry of the open level goes away', async () => {
    const remove = addEntry(weather());
    const view = await opened([...LAST_KEYS, 'return']);
    remove();
    expect(await levelsOf(view)).toBe(PLUGINS);
    expect(await listOf(view)).toHaveLength(6);
    await view.press('escape');
    expect(await levelsOf(view)).toBe('Status sidebar settings');
  });

  test('keeps the open level when a different entry arrives or goes away', async () => {
    addEntry(weather());
    const view = await opened([...LAST_KEYS, 'return', 'down']);
    addEntry(builds())();
    expect(await levelsOf(view)).toBe(`${PLUGINS} › Weather`);
    expect(await view.selectedRow()).toBe('Wind');
  });

  test.each([
    ['after the end of the old entry', true],
    ['before the end of the old entry', false],
  ])(
    'goes back after a hot reload %s, and the same row opens the new settings',
    async (_case, first) => {
      const remove = addEntry(weather());
      const view = await opened([...LAST_KEYS, 'return']);
      if (first) {
        remove();
      }
      addEntry(weather('Storm'));
      if (!first) {
        remove();
      }
      expect(await levelsOf(view)).toBe(PLUGINS);
      expect(await view.selectedRow()).toBe('Weather');
      await view.press('return');
      expect(await listOf(view)).toEqual(['› Start state ‹ last ›', '› Storm on']);
    },
  );

  test('stays at the level Plugins when the older of 2 equal ids shows again', async () => {
    addEntry(weather());
    const view = await opened([...LAST_KEYS, 'return']);
    const remove = addEntry(weather('Storm'));
    expect(await levelsOf(view)).toBe(PLUGINS);
    remove();
    expect(await levelsOf(view)).toBe(PLUGINS);
  });
});
