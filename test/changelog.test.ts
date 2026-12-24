import { describe, expect, test } from 'vitest';
import { readTopEntry } from '../scripts/changelog.ts';

const older = '## [1.0.3] - 2026-10-24\n\n### Fixed\n\n- Correct the old problem\n';
const links =
  '[1.0.4]: https://github.com/a1exk-dev/opencode-status-sidebar/releases/tag/v1.0.4\n' +
  '[1.0.3]: https://github.com/a1exk-dev/opencode-status-sidebar/releases/tag/v1.0.3\n';
const entry =
  '## [1.0.4] - 2026-12-22\n\n_Update now._\n\n### Fixed\n\n- Correct [the crash](https://example.com)\n';

describe('readTopEntry', () => {
  test('gives the text of the top entry without its heading and the older entries', () => {
    expect(readTopEntry(`# Changelog\n\n${entry}\n${older}\n${links}`, '1.0.4')).toEqual({
      text: '_Update now._\n\n### Fixed\n\n- Correct [the crash](https://example.com)',
    });
  });

  test('gives the text without the link definitions when the entry is the only one', () => {
    expect(readTopEntry(`# Changelog\n\n${entry}\n${links}`, '1.0.4')).toEqual({
      text: '_Update now._\n\n### Fixed\n\n- Correct [the crash](https://example.com)',
    });
  });

  test.each([
    ['Unreleased at the top', `## Unreleased\n\n- New\n\n${entry}`, '"## Unreleased"'],
    ['a different version at the top', older, '"## [1.0.3] - 2026-10-24"'],
    ['a heading without a date', '## [1.0.4]\n\n- New\n', '"## [1.0.4]"'],
    ['a heading without brackets', '## 1.0.4 - 2026-12-22\n', '"## 1.0.4 - 2026-12-22"'],
    ['no entry', '', 'no entry'],
  ])('fails %s and names the 2 values', (_, entries, actual) => {
    const result = readTopEntry(`# Changelog\n\n${entries}`, '1.0.4');
    expect(result).toEqual({ error: expect.stringContaining('"## [1.0.4] - YYYY-MM-DD"') });
    expect(result).toEqual({ error: expect.stringContaining(actual) });
  });
});
