import { describe, expect, test } from 'vitest';
import { parseOptions } from '../src/options.ts';

describe('parseOptions', () => {
  test('gives true for both options and no warning when the config entry has no options', () => {
    expect(parseOptions({})).toEqual({ sidebar: true, statusLine: true, warnings: [] });
  });

  test.each([
    [{ sidebar: true }, { sidebar: true, statusLine: true }],
    [{ sidebar: false }, { sidebar: false, statusLine: true }],
    [{ statusLine: true }, { sidebar: true, statusLine: true }],
    [{ statusLine: false }, { sidebar: true, statusLine: false }],
    [
      { sidebar: false, statusLine: false },
      { sidebar: false, statusLine: false },
    ],
  ])('uses the valid values of %o with no warning', (raw, expected) => {
    expect(parseOptions(raw)).toEqual({ ...expected, warnings: [] });
  });

  test.each([
    ['sidebar', 'false'],
    ['sidebar', 0],
    ['statusLine', null],
    ['statusLine', 'no'],
  ])('gives a warning and the default true when %s is %o', (name, value) => {
    const result = parseOptions({ [name]: value });
    expect(result).toEqual({
      sidebar: true,
      statusLine: true,
      warnings: [`"${name}" must be true or false. The Plugin uses true.`],
    });
  });

  test('gives one warning for each incorrect option', () => {
    expect(parseOptions({ sidebar: 'yes', statusLine: 1 }).warnings).toEqual([
      '"sidebar" must be true or false. The Plugin uses true.',
      '"statusLine" must be true or false. The Plugin uses true.',
    ]);
  });

  test('ignores an option that it does not know', () => {
    const raw = { statusLine: false, theme: 'dark' };
    expect(parseOptions(raw)).toEqual({ sidebar: true, statusLine: false, warnings: [] });
  });
});
