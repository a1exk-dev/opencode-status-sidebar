import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import { VersionsFooter } from '../src/plugins/sidebar/versions.tsx';

async function rows(width: number): Promise<Array<string>> {
  const t = await testRender(
    (): JSX.Element => <VersionsFooter versions={{ opencode: '2.5.1', opencodeTui: '0.1.0' }} />,
    { width, height: 4 },
  );
  // The first pass lays out the footer and gives it its width. The next passes draw the rows for that width.
  await t.renderOnce();
  await t.renderOnce();
  const frame = t.captureCharFrame();
  t.renderer.destroy();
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
