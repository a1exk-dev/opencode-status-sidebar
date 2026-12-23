import { describe, expect, test } from 'vitest';
import { builtinPlugins } from '../src/plugins/registry.ts';
import type { Json, RawOptions } from '../src/settings/options.ts';
import type { SettingEditor, Settings } from '../src/settings/settings.ts';
import { createSettings } from '../src/settings/settings.ts';
import type { Stored } from './fakes.ts';
import { fakeStorage, fakeToast, settleWrites } from './fakes.ts';
import { step } from './open-settings.ts';

// Makes the settings of the Built-in Sidebar plugins.
function open(
  options: RawOptions = {},
  saved: RawOptions = {},
): Pick<Settings<unknown>, 'warnings'> & {
  readonly rowLimit: (id: string) => SettingEditor | undefined;
  readonly saved: () => object;
} {
  const stored: Stored = new Map([['settings', saved]]);
  const { edit, warnings } = createSettings({
    options,
    plugins: builtinPlugins,
    storage: fakeStorage(stored),
    toast: fakeToast().toast,
  });
  return {
    warnings,
    rowLimit: (id) =>
      edit.plugins
        .find((plugin) => plugin.id === id)
        ?.own.find(({ label }) => label === 'Row limit'),
    saved: () => ({ ...stored.get('settings') }),
  };
}

// Gives the row limit of `MCP`.
function mcpLimit({ rowLimit }: ReturnType<typeof open>): SettingEditor {
  const editor = rowLimit('mcp');
  if (editor === undefined) {
    throw new Error('MCP has no row limit.');
  }
  return editor;
}

const mcpOption = (rowLimit: Json): RawOptions => ({ plugins: { mcp: { rowLimit } } });

describe('the row limit', () => {
  test('is 4 by default, only for the Sidebar plugins with a long list', () => {
    const { rowLimit } = open();
    expect(
      ['context', 'speed', 'todo', 'skills', 'mcp', 'agents'].map((id) => rowLimit(id)?.value()),
    ).toEqual([undefined, undefined, undefined, 4, 4, 4]);
  });

  test.each([1, 20, 'all'])('can be %o in cli.json and in the store', (value) => {
    const fromFile = open(mcpOption(value));
    expect([mcpLimit(fromFile).value(), fromFile.warnings]).toEqual([value, []]);
    expect(mcpLimit(open({}, { 'plugins.mcp.rowLimit': value })).value()).toBe(value);
  });

  test.each([0, 21, 1.5, '8'])('ignores %o in cli.json with a warning', (value) => {
    const settings = open(mcpOption(value));
    expect(mcpLimit(settings).value()).toBe(4);
    expect(settings.warnings).toEqual([
      '"plugins.mcp.rowLimit" must be a whole number from 1 to 20, or "all". The Plugin ignores this value in cli.json.',
    ]);
  });

  test('goes from 20 to all to 1, and the reverse', async () => {
    const editor = mcpLimit(open({}, { 'plugins.mcp.rowLimit': 20 }));
    expect([await step(editor), await step(editor)]).toEqual(['all', 1]);
    expect([await step(editor, -1), await step(editor, -1)]).toEqual(['all', 20]);
  });

  test('is 6 after 2 fast steps from 4', async () => {
    const settings = open();
    mcpLimit(settings).step(1);
    mcpLimit(settings).step(1);
    await settleWrites();
    expect(settings.saved()).toEqual({ 'plugins.mcp.rowLimit': 6 });
  });
});
