import { describe, expect, test } from 'vitest';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import { isFolded, pluginRows } from '../src/sidebar/rows.ts';

const plugin = (id: string, defaultFolded?: boolean): SidebarPlugin => ({
  id,
  title: id,
  render: () => undefined,
  ...(defaultFolded === undefined ? null : { defaultFolded }),
});

describe('isFolded', () => {
  test.each([
    [true, false, true],
    [false, true, false],
    [true, undefined, true],
    [false, undefined, false],
  ])('uses the stored value %o over defaultFolded %o', (stored, defaultFolded, expected) => {
    expect(isFolded(plugin('todo', defaultFolded), { todo: stored })).toBe(expected);
  });

  test.each([
    [true, true],
    [false, false],
  ])('uses defaultFolded %o when the store has no value', (defaultFolded, expected) => {
    expect(isFolded(plugin('todo', defaultFolded), { mcp: true })).toBe(expected);
  });

  test('gives expanded when the store and the Sidebar plugin have no value', () => {
    expect(isFolded(plugin('todo'), {})).toBe(false);
  });
});

describe('pluginRows', () => {
  test('gives no row for no Sidebar plugin', () => {
    expect(pluginRows([], {})).toEqual([]);
  });

  test('keeps the registry order and puts a rule above each Sidebar plugin after the first', () => {
    const plugins = [plugin('todo'), plugin('mcp'), plugin('lsp')];
    expect(pluginRows(plugins, {}).map((row) => [row.plugin.id, row.ruleAbove])).toEqual([
      ['todo', false],
      ['mcp', true],
      ['lsp', true],
    ]);
  });
});
