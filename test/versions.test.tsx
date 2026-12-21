import type { JSX } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import { versionLines, VersionsFooter } from '../src/plugins/sidebar/versions.tsx';
import { drawFrame } from './render.ts';

const versions = { opencode: '2.5.1', opencodeTui: '0.1.0' };

describe('versionLines', () => {
  test('gives 1 row when the row fits the width', () => {
    expect(versionLines(versions, 40)).toEqual(['opencode: 2.5.1 │ opencode-tui: 0.1.0']);
  });

  test('gives 1 row when the row is exactly as wide as the width', () => {
    expect(versionLines(versions, 37)).toEqual(['opencode: 2.5.1 │ opencode-tui: 0.1.0']);
  });

  test('gives 2 rows when 1 row is wider than the width', () => {
    expect(versionLines(versions, 36)).toEqual(['opencode: 2.5.1', 'opencode-tui: 0.1.0']);
  });
});

async function rows(width: number): Promise<Array<string>> {
  const frame = await drawFrame((): JSX.Element => <VersionsFooter versions={versions} />, {
    width,
    height: 4,
  });
  return frame
    .trimEnd()
    .split('\n')
    .map((row) => row.trimEnd());
}

describe('VersionsFooter', () => {
  test('draws both versions in 1 row at a wide width', async () => {
    expect(await rows(42)).toEqual(['opencode: 2.5.1 │ opencode-tui: 0.1.0']);
  });

  test('draws each version in its own row at a narrow width', async () => {
    expect(await rows(30)).toEqual(['opencode: 2.5.1', 'opencode-tui: 0.1.0']);
  });
});
