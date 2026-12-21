import { describe, expect, test } from 'vitest';
import { parseOptions } from '../src/options.ts';

describe('parseOptions', () => {
  test('gives true for both options and no warning when the config entry has no options', () => {
    expect(parseOptions({})).toEqual({
      sidebar: true,
      sidebarMode: 'replace',
      statusLine: true,
      warnings: [],
    });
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
    expect(parseOptions(raw)).toEqual({ ...expected, sidebarMode: 'replace', warnings: [] });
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
      sidebarMode: 'replace',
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
    expect(parseOptions(raw)).toEqual({
      sidebar: true,
      sidebarMode: 'replace',
      statusLine: false,
      warnings: [],
    });
  });

  test.each(['replace', 'append'])('uses sidebarMode %o with no warning', (mode) => {
    expect(parseOptions({ sidebarMode: mode })).toEqual({
      sidebar: true,
      sidebarMode: mode,
      statusLine: true,
      warnings: [],
    });
  });

  test.each(['Append', 'hide', true, 1, null])(
    'gives a warning and the default "replace" when sidebarMode is %o',
    (value) => {
      expect(parseOptions({ sidebarMode: value })).toEqual({
        sidebar: true,
        sidebarMode: 'replace',
        statusLine: true,
        warnings: ['"sidebarMode" must be "replace" or "append". The Plugin uses "replace".'],
      });
    },
  );

  test.each(['append', 'replace', 'hide'])(
    'gives one warning that sidebar: false wins when sidebarMode is %o',
    (value) => {
      expect(parseOptions({ sidebar: false, sidebarMode: value })).toEqual({
        sidebar: false,
        sidebarMode: 'replace',
        statusLine: true,
        warnings: ['"sidebar" is false, so the Plugin ignores "sidebarMode".'],
      });
    },
  );
});
