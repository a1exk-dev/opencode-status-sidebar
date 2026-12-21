import type { JSX } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import type { Line } from '../src/plugins/sidebar/versions.tsx';
import { versionLines, VersionsFooter } from '../src/plugins/sidebar/versions.tsx';
import { drawFrame, theme } from './render.ts';

const versions = { opencode: '2.5.1', opencodeTui: '0.1.0' };
const colors = { base: theme.text.base, muted: theme.text.muted, faint: theme.text.faint };

const text = (lines: ReadonlyArray<Line>): Array<string> =>
  lines.map((line) => line.map((segment) => segment.text).join(''));

describe('versionLines', () => {
  test('gives 1 row with the Theme name when the row fits the width', () => {
    expect(text(versionLines(versions, 'inherit', 50))).toEqual([
      'opencode: 2.5.1 │ opencode-tui: 0.1.0, inherit',
    ]);
  });

  test('gives 1 row when the row is exactly as wide as the width', () => {
    expect(text(versionLines(versions, 'inherit', 46))).toEqual([
      'opencode: 2.5.1 │ opencode-tui: 0.1.0, inherit',
    ]);
  });

  test('gives 2 rows with the Theme name after the opencode-tui version when 1 row is wider than the width', () => {
    expect(text(versionLines(versions, 'inherit', 45))).toEqual([
      'opencode: 2.5.1',
      'opencode-tui: 0.1.0, inherit',
    ]);
  });
});

async function rows(width: number): Promise<Array<string>> {
  const frame = await drawFrame(
    (): JSX.Element => <VersionsFooter versions={versions} themeName="inherit" colors={colors} />,
    { width, height: 4 },
  );
  return frame
    .trimEnd()
    .split('\n')
    .map((row) => row.trimEnd());
}

describe('VersionsFooter', () => {
  test('draws both versions in 1 row at a wide width', async () => {
    expect(await rows(50)).toEqual(['opencode: 2.5.1 │ opencode-tui: 0.1.0, inherit']);
  });

  test('draws each version in its own row at a narrow width', async () => {
    expect(await rows(30)).toEqual(['opencode: 2.5.1', 'opencode-tui: 0.1.0, inherit']);
  });
});
