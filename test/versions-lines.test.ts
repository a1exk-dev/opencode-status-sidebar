import { describe, expect, test } from 'vitest';
import { versionLines } from '../src/plugins/sidebar/versions.tsx';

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
