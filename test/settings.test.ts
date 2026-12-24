import { describe, expect, test } from 'vitest';
import type { RawOptions } from '../src/settings/options.ts';
import { choiceSetting } from '../src/settings/setting.ts';
import { settleWrites } from './fakes.ts';
import { mcp, openSettings, ownEditor, step, todo } from './open-settings.ts';

const DEFAULT = 'default';
const FILE = 'cli.json';

describe('the value of a setting', () => {
  test.each([
    ['the default', undefined, undefined, 'replace', 'replace', DEFAULT],
    ['the value of cli.json', 'append', undefined, 'append', 'append', FILE],
    ['the saved value', undefined, 'append', 'append', 'replace', DEFAULT],
    ['the saved value before cli.json', 'append', 'replace', 'replace', 'append', FILE],
    ['cli.json for an incorrect saved value', 'append', 'hide', 'append', 'append', FILE],
    ['the default for an incorrect saved value', undefined, 7, 'replace', 'replace', DEFAULT],
    ['the default for 2 incorrect values', 'hide', null, 'replace', 'replace', DEFAULT],
    ['the saved value before an incorrect option', 'hide', 'append', 'append', 'replace', DEFAULT],
    // The user gave the default in `cli.json`, so a reset gives the value from there.
    ['the default in cli.json', 'replace', undefined, 'replace', 'replace', FILE],
  ])('is %s', (_case, option, saved, expected, value, place) => {
    const { read, edit } = openSettings({
      options: { sidebarMode: option },
      saved: saved === undefined ? {} : { sidebarMode: saved },
    });
    expect(read.sidebarMode()).toBe(expected);
    expect(edit.sidebarMode.value()).toBe(expected);
    expect(edit.sidebarMode.resetTo).toEqual({ value, place });
  });

  test('does not change with an incorrect value of a different setting', () => {
    const { read, saved, toasts, warnings } = openSettings({
      saved: { sidebar: 'no', sidebarMode: 'append', 'plugins.mcp.enabled': false },
    });
    expect([read.sidebar(), read.sidebarMode()]).toEqual([true, 'append']);
    expect(read.plugins()).toEqual([todo]);
    expect(saved()).toMatchObject({ sidebar: 'no' });
    expect([toasts, warnings]).toEqual([[], []]);
  });
});

describe('the settings of a Sidebar plugin', () => {
  test('turn it off in cli.json, and a saved value turns it on again', () => {
    const options = { plugins: { mcp: { enabled: false } } };
    expect(openSettings({ options }).read.plugins()).toEqual([todo]);
    const saved = { 'plugins.mcp.enabled': true };
    expect(openSettings({ options, saved }).read.plugins()).toEqual([todo, mcp]);
  });

  test('give a function for each own setting', async () => {
    const { read, edit } = openSettings({
      options: { plugins: { mcp: { size: 3 } } },
      saved: { 'plugins.mcp.sound': true },
    });
    const own = read.own(mcp);
    expect([own.size(), own.sound()]).toEqual([3, true]);
    const [sound, size] = edit.plugins[1]?.own ?? [];
    expect([sound?.label, size?.label]).toEqual(['Sound', 'Size']);
    if (size !== undefined) {
      await step(size);
    }
    expect(own.size()).toBe('all');
  });
});

describe('a step', () => {
  test('saves only its own setting', async () => {
    const other = { sidebar: 'no', 'plugins.limits.size': 9 };
    const { edit, saved } = openSettings({ saved: other });
    expect(await step(edit.sidebarMode)).toBe('append');
    expect(saved()).toEqual({ ...other, sidebarMode: 'append' });
  });

  test.each([
    ['the default', {}, 'append'],
    ['cli.json', { sidebarMode: 'append' }, 'replace'],
  ])('to the value of %s deletes the saved value', async (_place, options, mode) => {
    const { edit, saved } = openSettings({ options, saved: { sidebarMode: mode } });
    expect(edit.sidebarMode.changed()).toBe(true);
    await step(edit.sidebarMode);
    expect(saved()).toEqual({});
    expect(edit.sidebarMode.changed()).toBe(false);
  });

  test('goes from the last value to the first value, and the reverse', async () => {
    const size = openSettings({ saved: { 'plugins.mcp.size': 'all' } }).edit.plugins[1]?.own[1];
    if (size === undefined) {
      throw new Error('MCP has no size.');
    }
    expect(await step(size)).toBe(1);
    expect(await step(size, -1)).toBe('all');
    expect(await step(size, -1)).toBe(3);
  });

  test('before the end of the write of an earlier step gives 2 steps', async () => {
    const { edit, saved } = openSettings();
    const size = edit.plugins[1]?.own[1];
    size?.step(1);
    size?.step(1);
    await settleWrites();
    expect(saved()).toEqual({ 'plugins.mcp.size': 'all' });
  });

  test('from an incorrect saved value starts at the value that applies', async () => {
    const { edit, saved } = openSettings({ saved: { 'plugins.mcp.size': 'big' } });
    edit.plugins[1]?.own[1]?.step(1);
    await settleWrites();
    expect(saved()).toEqual({ 'plugins.mcp.size': 3 });
  });
});

describe('a choice of numbers', () => {
  const days = choiceSetting({ label: 'Days', help: 'The days.', values: [1, 3, 7], default: 3 });
  const plugins = [{ id: 'acme.weather', title: 'Weather', settings: { days } }];

  test('has the values of its declaration, and saves a number', async () => {
    const settings = openSettings({
      plugins,
      options: { plugins: { 'acme.weather': { days: 7 } } },
    });
    const editor = ownEditor(settings, 'acme.weather', 'Days');
    expect(editor.value()).toBe(7);
    expect(await step(editor, -1)).toBe(3);
    expect(settings.saved()).toEqual({ 'plugins.acme.weather.days': 3 });
  });

  test('gives a warning with the numbers for a string', () => {
    const options = { plugins: { 'acme.weather': { days: '7' } } };
    expect(openSettings({ plugins, options }).warnings).toEqual([
      '"plugins.acme.weather.days" must be 1, 3, or 7. The Plugin ignores this value in cli.json.',
    ]);
  });
});

describe('a reset', () => {
  test.each([false, 'no'])('deletes only the saved value %o of its setting', async (value) => {
    const { read, edit, saved } = openSettings({
      saved: { sidebar: value, sidebarMode: 'append', later: 1 },
    });
    expect(edit.sidebar.changed()).toBe(true);
    edit.sidebar.reset();
    await settleWrites();
    expect(saved()).toEqual({ sidebarMode: 'append', later: 1 });
    expect(read.sidebar()).toBe(true);
  });
});

describe('the reset of all settings', () => {
  test('deletes each saved value, also an incorrect one and one of a newer version', async () => {
    const { read, edit, saved } = openSettings({
      options: { sidebarMode: 'append' },
      saved: {
        sidebar: 'no',
        sidebarMode: 'replace',
        order: ['mcp'],
        'plugins.mcp.size': 3,
        'plugins.limits.size': 9,
      },
    });
    expect(edit.all.changedCount()).toBe(5);
    edit.all.reset();
    await settleWrites();
    expect(saved()).toEqual({});
    expect(edit.all.changedCount()).toBe(0);
    expect(read.sidebarMode()).toBe('append');
    expect(read.plugins()).toEqual([todo, mcp]);
  });

  test('has a count of 0 with no saved value, also with an option in cli.json', () => {
    expect(openSettings({ options: { sidebar: false } }).edit.all.changedCount()).toBe(0);
  });
});

test('a failed write gives an error toast and keeps the value', async () => {
  const { edit, toasts } = openSettings({ write: 'rejects' });
  expect(await step(edit.sidebar)).toBe(true);
  expect(toasts).toEqual([
    {
      variant: 'error',
      title: 'opencode-status-sidebar',
      message: 'opencode-status-sidebar did not save the settings.',
    },
  ]);
});

describe('the warnings', () => {
  const ENABLED =
    '"plugins.mcp.enabled" must be true or false. The Plugin ignores this value in cli.json.';

  test.each<[string, RawOptions, ReadonlyArray<string>]>([
    ['no option', {}, []],
    [
      'only correct options',
      { sidebar: false, sidebarMode: 'append', plugins: { mcp: { enabled: true, size: 'all' } } },
      [],
    ],
    ['unknown names', { theme: 'dark', plugins: { limits: 1, mcp: { color: 'red' } } }, []],
    [
      'incorrect options',
      { sidebar: 'false', sidebarMode: 'hide', plugins: { mcp: { enabled: 0, size: '2' } } },
      [
        '"sidebar" must be true or false. The Plugin ignores this value in cli.json.',
        '"sidebarMode" must be "replace" or "append". The Plugin ignores this value in cli.json.',
        ENABLED,
        '"plugins.mcp.size" must be 1, 2, 3, or "all". The Plugin ignores this value in cli.json.',
      ],
    ],
    [
      'null',
      { sidebar: null },
      ['"sidebar" must be true or false. The Plugin ignores this value in cli.json.'],
    ],
    [
      'a list in place of the Sidebar plugins',
      { plugins: ['mcp'] },
      ['"plugins" must be an object. The Plugin ignores this value in cli.json.'],
    ],
    [
      'a value in place of the settings of a Sidebar plugin',
      { plugins: { mcp: false } },
      ['"plugins.mcp" must be an object. The Plugin ignores this value in cli.json.'],
    ],
  ])('for %s', (_case, options, expected) => {
    expect(openSettings({ options }).warnings).toEqual(expected);
  });

  test('also tell about an incorrect option when a saved value wins', () => {
    const { warnings } = openSettings({
      options: { plugins: { mcp: { enabled: 'no' } } },
      saved: { 'plugins.mcp.enabled': false },
    });
    expect(warnings).toEqual([ENABLED]);
  });
});
