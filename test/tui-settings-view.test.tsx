import { afterEach, describe, expect, test } from 'vitest';
import type { OpenedView } from './open-settings-view.tsx';
import { openSettingsView } from './open-settings-view.tsx';
import { dialogTheme } from './render.ts';

const ACCENT = dialogTheme.hue.accent[500];
const APPEND = { sidebarMode: 'append' };

let view: OpenedView | undefined;
afterEach(() => {
  view?.destroy();
  view = undefined;
});

async function opened(...input: Parameters<typeof openSettingsView>): Promise<OpenedView> {
  view = await openSettingsView(...input);
  return view;
}

// Gives a row of a setting, with 1 space for each gap.
const rowOf = async ({ rows }: OpenedView, label: string): Promise<string | undefined> =>
  (await rows())
    .find((row) => new RegExp(`^› ${label} {2}`, 'u').test(row))
    ?.replaceAll(/ +/gu, ' ');

// The label of the selected row. Only this row has the signs for a step.
const selectedOf = async ({ rows }: OpenedView): Promise<string | undefined> =>
  (await rows()).flatMap(
    (row) => /^› (?<label>.+?) {2}.*‹ .* ›$/u.exec(row)?.groups?.['label'] ?? [],
  )[0];

// The help text and the text about the reset.
const helpOf = async ({ rows }: OpenedView): Promise<ReadonlyArray<string>> =>
  (await rows()).slice(4, -2);

const placements = ({ fake }: OpenedView): ReadonlyArray<string> =>
  fake.claims
    .filter(fake.draws)
    .flatMap((claim) => Object.keys(claim).filter((key) => key !== 'render'));

test('the top level shows Sidebar and Sidebar mode, the help text, and the keys', async () => {
  const { rows } = await opened();
  expect(await rows()).toEqual([
    `Status sidebar settings${'esc'.padStart(33)}`,
    '═'.repeat(56),
    `› Sidebar${'‹ on ›'.padStart(47)}`,
    // The space for the sign `›` stays, so the values are in 1 column.
    `› Sidebar mode${'replace'.padStart(40)}`,
    'Shows the Sidebar of this Plugin.',
    '─'.repeat(56),
    '↑↓ select  enter/←→ change  r reset  esc close',
  ]);
});

test('the colors come from the dialog surface of the theme', async () => {
  const screen = await opened();
  expect(await screen.colorOf('Status sidebar settings')).toEqual(dialogTheme.text.base);
  expect(await screen.colorOf('Status sidebar settings', 'esc')).toEqual(dialogTheme.text.muted);
  expect(await screen.colorOf('› Sidebar  ', 'Sidebar')).toEqual(ACCENT);
  expect(await screen.colorOf('› Sidebar  ', 'on')).toEqual(dialogTheme.text.feedback.success.base);
  expect(await screen.colorOf('Sidebar mode')).toEqual(dialogTheme.text.base);
  expect(await screen.colorOf('Sidebar mode', 'replace')).toEqual(dialogTheme.text.base);
  await screen.press('return');
  expect(await screen.colorOf('› Sidebar  ', 'off')).toEqual(dialogTheme.text.faint);
});

describe('the keys', () => {
  test('↑ and ↓ select a row, and the first row follows the last row', async () => {
    const screen = await opened();
    expect(await selectedOf(screen)).toBe('Sidebar');
    await screen.press('down');
    expect(await selectedOf(screen)).toBe('Sidebar mode');
    expect(await helpOf(screen)).toEqual(['append keeps the opencode sidebar items.']);
    await screen.press('down');
    expect(await selectedOf(screen)).toBe('Sidebar');
    await screen.press('up');
    expect(await selectedOf(screen)).toBe('Sidebar mode');
  });

  test.each(['return', 'space', 'right', 'left'])(
    '%s changes the selected setting, and the Sidebar changes at once',
    async (key) => {
      const screen = await opened();
      await screen.press('down');
      expect(placements(screen)).toEqual(['replace', 'replace']);
      await screen.press(key);
      expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • ‹ append ›');
      expect(placements(screen)).toEqual(['append', 'append']);
      await screen.press(key);
      expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode ‹ replace ›');
    },
  );

  test('r resets only the selected setting', async () => {
    const screen = await opened({ settings: { ...APPEND, sidebar: false } });
    await screen.press('down');
    await screen.press('r');
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode ‹ replace ›');
    expect(await rowOf(screen, 'Sidebar')).toBe('› Sidebar • off');
  });

  test('esc closes the dialog at the top level', async () => {
    const screen = await opened();
    await screen.press('escape');
    expect(await screen.dialog.frame()).toBeUndefined();
  });
});

describe('the mouse', () => {
  test('the pointer selects a row', async () => {
    const screen = await opened();
    await screen.pointAt('Sidebar mode');
    expect(await selectedOf(screen)).toBe('Sidebar mode');
  });

  test.each(['Sidebar mode', 'replace'])('a click on %s does the same as enter', async (text) => {
    const screen = await opened();
    await screen.clickOn('Sidebar mode', text);
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • ‹ append ›');
  });

  test.each(['‹', '›'])('a click on %s changes the value 1 time', async (sign) => {
    const screen = await opened();
    await screen.pointAt('Sidebar mode');
    await screen.clickOn('Sidebar mode', sign);
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • ‹ append ›');
  });

  test('a click with the right button changes nothing', async () => {
    const screen = await opened();
    await screen.clickOn('Sidebar mode', 'replace', 2);
    expect(placements(screen)).toEqual(['replace', 'replace']);
  });

  test('a click on esc closes the dialog', async () => {
    const screen = await opened();
    await screen.clickOn('Status sidebar settings', 'esc');
    expect(await screen.dialog.frame()).toBeUndefined();
  });
});

describe('a changed setting', () => {
  test('has the mark, and the help tells the default', async () => {
    const screen = await opened({ settings: APPEND });
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • append');
    expect(await screen.colorOf('Sidebar mode', '•')).toEqual(ACCENT);
    expect(await helpOf(screen)).toEqual(['Shows the Sidebar of this Plugin.']);
    await screen.press('down');
    expect(await helpOf(screen)).toEqual([
      'append keeps the opencode sidebar items.',
      '• changed, reset: replace (default)',
    ]);
  });

  test('has the value of cli.json as the reset value', async () => {
    const screen = await opened({ options: { sidebar: false }, settings: { sidebar: true } });
    expect(await helpOf(screen)).toEqual([
      'Shows the Sidebar of this Plugin.',
      '• changed, reset: off (cli.json)',
    ]);
    await screen.press('r');
    expect(await rowOf(screen, 'Sidebar')).toBe('› Sidebar ‹ off ›');
    expect(await helpOf(screen)).toEqual(['Shows the Sidebar of this Plugin.']);
  });
});

test('a change of Sidebar to off removes the Sidebar and keeps the dialog open', async () => {
  const screen = await opened();
  expect((await screen.frame()).join('\n')).toContain('Context:');
  await screen.press('return');
  expect((await screen.frame()).join('\n')).not.toContain('Context:');
  expect(await rowOf(screen, 'Sidebar')).toBe('› Sidebar • ‹ off ›');
  await screen.press('return');
  expect(placements(screen)).toEqual(['replace', 'replace']);
});
