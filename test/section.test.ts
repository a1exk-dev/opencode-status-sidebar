import { describe, expect, test } from 'vitest';
import type { Section } from '../src/plugins/sidebar/section.ts';
import { isFolded, sectionRows } from '../src/plugins/sidebar/section.ts';

const section = (id: string, defaultFolded?: boolean): Section => ({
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
    expect(isFolded(section('todo', defaultFolded), { todo: stored })).toBe(expected);
  });

  test.each([
    [true, true],
    [false, false],
  ])('uses defaultFolded %o when the store has no value', (defaultFolded, expected) => {
    expect(isFolded(section('todo', defaultFolded), { mcp: true })).toBe(expected);
  });

  test('gives expanded when the store and the Section have no value', () => {
    expect(isFolded(section('todo'), {})).toBe(false);
  });
});

describe('sectionRows', () => {
  test('gives no row for no Section', () => {
    expect(sectionRows([], {})).toEqual([]);
  });

  test('keeps the registry order and puts a rule above each Section after the first', () => {
    const sections = [section('todo'), section('mcp'), section('lsp')];
    expect(sectionRows(sections, {}).map((row) => [row.section.id, row.ruleAbove])).toEqual([
      ['todo', false],
      ['mcp', true],
      ['lsp', true],
    ]);
  });

  test('puts a blank row above the rule only after an expanded Section', () => {
    const sections = [section('todo'), section('mcp', true), section('lsp')];
    expect(sectionRows(sections, {}).map((row) => [row.folded, row.gapAbove])).toEqual([
      [false, false],
      [true, true],
      [false, false],
    ]);
  });
});
