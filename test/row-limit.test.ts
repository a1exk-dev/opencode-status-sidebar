import { describe, expect, test } from 'vitest';
import { builtinPlugins } from '../src/plugins/builtin-plugins.ts';
import type { Json, RawOptions } from '../src/settings/options.ts';
import type { SettingEditor } from '../src/settings/settings.ts';
import { settleWrites } from './fakes.ts';
import { BUILTIN_IDS, openSettings, ownEditor, step } from './open-settings.ts';

const LABEL = 'Row limit';

// Makes the settings of the Built-in Sidebar plugins.
const open = (options: RawOptions = {}, saved: RawOptions = {}): ReturnType<typeof openSettings> =>
  openSettings({ options, saved, plugins: builtinPlugins });

const mcpLimit = (settings: ReturnType<typeof open>): SettingEditor =>
  ownEditor(settings, 'mcp', LABEL);

const mcpOption = (rowLimit: Json): RawOptions => ({ plugins: { mcp: { rowLimit } } });

describe('the row limit', () => {
  test('is 4 by default, only for the Sidebar plugins with a long list', () => {
    const { edit } = open();
    const limits = edit.plugins.map(({ id, own }) => [
      id,
      own.find(({ label }) => label === LABEL)?.value(),
    ]);
    expect(limits).toEqual(
      BUILTIN_IDS.map((id) => [id, ['skills', 'mcp', 'agents'].includes(id) ? 4 : undefined]),
    );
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
