import { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { FooterLine } from '../src/plugins/sidebar/versions.tsx';
import { versionLines, VersionsFooter } from '../src/plugins/sidebar/versions.tsx';
import { drawColors, drawFrame, theme } from './render.ts';

const versions = { opencode: '2.5.1', statusSidebar: '0.1.0' };

const text = (lines: ReadonlyArray<FooterLine>): Array<string> =>
  lines.map((line) => line.map((segment) => segment.text).join(''));

describe('versionLines', () => {
  test('gives 1 row with the Theme name when the row fits the width', () => {
    expect(text(versionLines(versions, 50))).toEqual([
      'opencode: 2.5.1 │ status-sidebar: 0.1.0, inherit',
    ]);
  });

  test('gives 1 row when the row is exactly as wide as the width', () => {
    expect(text(versionLines(versions, 48))).toEqual([
      'opencode: 2.5.1 │ status-sidebar: 0.1.0, inherit',
    ]);
  });

  test('gives 2 rows with the Theme name after the opencode-status-sidebar version when 1 row is wider than the width', () => {
    expect(text(versionLines(versions, 47))).toEqual([
      'opencode: 2.5.1',
      'status-sidebar: 0.1.0, inherit',
    ]);
  });
});

async function rows(width: number): Promise<Array<string>> {
  const frame = await drawFrame(
    (): JSX.Element => <VersionsFooter versions={versions} theme={theme} />,
    { width, height: 4 },
  );
  return frame
    .trimEnd()
    .split('\n')
    .map((row) => row.trimEnd());
}

describe('VersionsFooter', () => {
  test('draws both versions in 1 row at a wide width', async () => {
    expect(await rows(50)).toEqual(['opencode: 2.5.1 │ status-sidebar: 0.1.0, inherit']);
  });

  test('draws each version in its own row at a narrow width', async () => {
    expect(await rows(30)).toEqual(['opencode: 2.5.1', 'status-sidebar: 0.1.0, inherit']);
  });

  test('draws in the new colors after a change of the opencode theme', async () => {
    const light = RGBA.fromHex('#111111');
    const [base, setBase] = createSignal(theme.text.base);
    const changing = {
      text: {
        get base() {
          return base();
        },
        muted: theme.text.muted,
        faint: theme.text.faint,
      },
    };
    const { rows, fg } = await drawColors(
      (): JSX.Element => <VersionsFooter versions={versions} theme={changing} />,
      { width: 50, height: 1 },
      () => setBase(light),
    );
    expect(fg(0, (rows[0] ?? '').indexOf('2.5.1'))).toEqual(light);
  });
});
