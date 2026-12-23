import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';

const sdk = await import('../src/sdk.ts');

const VALUES = [
  'registerSidebarPlugin',
  'Mark',
  'ListRow',
  'LongList',
  'ClosedList',
  'ClickItem',
  'Tally',
  'Percentage',
  'useTheme',
  'MARK_COLUMNS',
  'toggleSetting',
  'choiceSetting',
  'rowLimitSetting',
];

const PROP_TYPES = [
  'Label',
  'Glyph',
  'State',
  'ItemMark',
  'MarkItem',
  'TallyItem',
  'OpenState',
  'RowLimit',
  'SidebarTheme',
];

// `SidebarPlugin` and the types that it uses.
const CONTRACT_TYPES = [
  'SidebarPlugin',
  'SidebarPluginContent',
  'PublicInput',
  'OwnValues',
  'NoValues',
  'OwnSettings',
  'OwnReaders',
  'Setting',
  'SettingValue',
];

test('exports exactly the values for an author', () => {
  expect(Object.keys(sdk).toSorted()).toEqual(VALUES.toSorted());
});

// A type has no value at run time, so this test reads the export statements of the file.
test('exports exactly the types for an author', async () => {
  const source = await readFile(new URL('../src/sdk.ts', import.meta.url), 'utf8');
  const statements = source.match(/^export [^;]*;/gm) ?? [];
  const types = statements.flatMap((statement) => {
    const names = /^export type \{([^}]*)\} from '[^']+';$/.exec(statement)?.[1];
    // A statement in a different form can export a type that this test does not see.
    if (names === undefined) {
      expect(statement).toMatch(/^export \{[^}]*\} from '[^']+';$/);
      expect(statement).not.toMatch(/\btype\b/);
      return [];
    }
    return names
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name !== '');
  });
  expect(types.toSorted()).toEqual([...PROP_TYPES, ...CONTRACT_TYPES].toSorted());
});

test('the type of `choiceSetting` rejects a default that is not one of the values', () => {
  const common = { label: 'Unit', help: 'The unit.' };
  // @ts-expect-error The values do not have `k`.
  const setting = sdk.choiceSetting({ ...common, values: ['c', 'f'], default: 'k' });
  expect(setting.expected).toBe('"c" or "f"');
});
