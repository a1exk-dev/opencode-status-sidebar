import { afterEach, expect, test, vi } from 'vitest';
import type { Setting } from '../src/settings/setting.ts';
import type { OpenedView } from './open-settings-view.tsx';
import { openSettingsView } from './open-settings-view.tsx';
import { openSettings } from './open-settings.ts';

const COUNT = 8;
const HELP = 'x'.repeat(56);

// They need 2 lines in 44 columns.
const KEYS = [
  { key: '↑↓', action: 'select' },
  { key: 'enter/←→', action: 'change' },
  { key: 'r', action: 'reset' },
  { key: 'esc', action: 'close this dialog' },
];

const size = (index: number): Setting => ({
  label: `Size ${index}`,
  help: HELP,
  values: [1, 2, 3, 'all'],
  default: 2,
  expected: '1, 2, 3, or "all"',
});

// The top level has only a small number of rows, and each of them has 2 values. This level has 8 rows with 4 values.
vi.mock(import('../src/settings-view/top-level.ts'), async (importOriginal) => {
  const { settingRow } = await import('../src/settings-view/row.ts');
  return {
    ...(await importOriginal()),
    topLevel: () => {
      const settings = Object.fromEntries(
        Array.from({ length: COUNT }, (_value, index) => [`size${index}`, size(index)]),
      );
      const own = openSettings({ plugins: [{ id: 'mcp', title: 'MCP', settings }] }).edit.plugins[0]
        ?.own;
      const rows = (own ?? []).map((editor) => settingRow(editor.label, editor));
      return { title: 'Status sidebar settings', rows: () => rows, keys: KEYS };
    },
  };
});

let view: OpenedView | undefined;
afterEach(() => {
  view?.destroy();
  view = undefined;
});

async function opened(width: number, height: number): Promise<OpenedView> {
  view = await openSettingsView({}, { width, height });
  return view;
}

const labels = (rows: ReadonlyArray<string>): ReadonlyArray<string> =>
  rows.flatMap((row) => /Size \d/u.exec(row)?.[0] ?? []);

test('all rows show when they fit', async () => {
  const { rows } = await opened(160, 40);
  expect(labels(await rows())).toHaveLength(COUNT);
});

test('← and ‹ give the previous value, and → and › give the next value', async () => {
  const screen = await opened(160, 40);
  const value = async (): Promise<string | undefined> =>
    /‹ (?<value>.+) ›/u.exec((await screen.rows()).join('\n'))?.groups?.['value'];
  await screen.press('left');
  expect(await value()).toBe('1');
  await screen.press('left');
  expect(await value()).toBe('all');
  await screen.press('right');
  await screen.press('right');
  expect(await value()).toBe('2');
  await screen.clickOn('Size 0', '‹');
  expect(await value()).toBe('1');
  await screen.clickOn('Size 0', ' ›');
  await screen.clickOn('Size 0', '2');
  expect(await value()).toBe('3');
});

test.each([
  [18, 4],
  [17, 3],
])(
  'on a screen with %i rows, only the list scrolls, and the selected row stays visible',
  async (height, shown) => {
    const screen = await opened(50, height);
    const first = await screen.rows();
    for (let index = 1; index < COUNT; index += 1) {
      await screen.press('down');
      const rows = await screen.rows();
      expect(rows.find((row) => row.includes('‹'))).toContain(`Size ${index}`);
      expect(labels(rows)).toHaveLength(shown);
      expect(rows[0]).toBe(first[0]);
    }
    await screen.press('down');
    expect(labels(await screen.rows())[0]).toBe('Size 0');
  },
);

test('on a screen with 50 columns and 18 rows, the title, the help, and the 2 lines of keys stay visible', async () => {
  const screen = await opened(50, 18);
  const rows = await screen.rows();
  expect(rows[0]).toMatch(/^Status sidebar settings +esc$/u);
  // The dialog has 48 columns, and 4 of them are at the sides.
  expect(rows[1]).toBe('═'.repeat(44));
  expect(rows.slice(-3)).toEqual([
    '─'.repeat(44),
    '↑↓ select  enter/←→ change  r reset',
    'esc close this dialog',
  ]);
  expect(rows).toContain('x'.repeat(44));
});

// The label of the selected row on the screen. Only the selected row shows `‹`.
const selectedOf = async ({ rows }: OpenedView): Promise<string | undefined> =>
  labels((await rows()).filter((row) => row.includes('‹')))[0];

test('after a scroll with the wheel, the selected row is the nearest visible row', async () => {
  const screen = await opened(50, 18);
  await screen.press('down');
  await screen.rows();
  await screen.dialog.scroll('down', 6);
  expect(labels(await screen.rows())).toEqual(['Size 1', 'Size 2', 'Size 3', 'Size 4']);
  expect(await selectedOf(screen)).toBe('Size 1');
  await screen.dialog.scroll('down', 6);
  expect(await selectedOf(screen)).toBe('Size 2');
  await screen.press('right');
  expect((await screen.rows()).find((row) => row.includes('Size 2'))).toMatch(/• ‹ 3 ›$/u);
  await screen.press('up');
  await screen.press('up');
  await screen.press('up');
  expect(await selectedOf(screen)).toBe('Size 7');
  await screen.dialog.scroll('up', 6);
  expect(await selectedOf(screen)).toBe('Size 6');
});

test('a lower screen keeps the selected row visible', async () => {
  const screen = await opened(160, 40);
  await screen.press('up');
  await screen.rows();
  screen.resize(160, 18);
  await screen.rows();
  expect(labels(await screen.rows())).toContain('Size 7');
});

test('on a very low screen, the list keeps 3 rows', async () => {
  const screen = await opened(50, 12);
  await screen.dialog.frame();
  // The other parts of the dialog have 14 rows.
  expect(screen.fake.dialogs.area()?.height).toBe(17);
});
