import { describe, expect, test } from 'vitest';
import { parseOptions } from '../src/options.ts';

describe('parseOptions', () => {
  test('gives the default values and no warning when the config entry has no options', () => {
    expect(parseOptions({})).toEqual({
      sidebar: true,
      sidebarMode: 'replace',
      warnings: [],
    });
  });

  test.each([true, false])('uses sidebar %o with no warning', (sidebar) => {
    expect(parseOptions({ sidebar })).toEqual({ sidebar, sidebarMode: 'replace', warnings: [] });
  });

  test.each(['false', 0, null])(
    'gives a warning and the default true when sidebar is %o',
    (value) => {
      expect(parseOptions({ sidebar: value })).toEqual({
        sidebar: true,
        sidebarMode: 'replace',
        warnings: ['"sidebar" must be true or false. The Plugin uses true.'],
      });
    },
  );

  test('gives one warning for each incorrect option', () => {
    expect(parseOptions({ sidebar: 'yes', sidebarMode: 'hide' }).warnings).toEqual([
      '"sidebar" must be true or false. The Plugin uses true.',
      '"sidebarMode" must be "replace" or "append". The Plugin uses "replace".',
    ]);
  });

  test('ignores an option that it does not know', () => {
    const raw = { sidebar: false, theme: 'dark' };
    expect(parseOptions(raw)).toEqual({
      sidebar: false,
      sidebarMode: 'replace',
      warnings: [],
    });
  });

  test.each(['replace', 'append'])('uses sidebarMode %o with no warning', (mode) => {
    expect(parseOptions({ sidebarMode: mode })).toEqual({
      sidebar: true,
      sidebarMode: mode,
      warnings: [],
    });
  });

  test.each(['Append', 'hide', true, 1, null])(
    'gives a warning and the default "replace" when sidebarMode is %o',
    (value) => {
      expect(parseOptions({ sidebarMode: value })).toEqual({
        sidebar: true,
        sidebarMode: 'replace',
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
        warnings: ['"sidebar" is false, so the Plugin ignores "sidebarMode".'],
      });
    },
  );
});
