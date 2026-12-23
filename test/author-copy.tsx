import { vi } from 'vitest';
import type { ListRow, Mark, registerSidebarPlugin, Tally, useTheme } from '../src/sdk.ts';

export type Copy = {
  readonly registerSidebarPlugin: typeof registerSidebarPlugin;
  readonly useTheme: typeof useTheme;
  readonly ListRow: typeof ListRow;
  readonly Mark: typeof Mark;
  readonly Tally: typeof Tally;
};

// The modules that the test and the Sidebar use. `vi.resetModules` makes a later import load new ones.
const solid = await import('solid-js');
const openTuiSolid = await import('@opentui/solid');
const pluginTui = await import('@opencode/plugin/tui');

// Loads a second copy of the code for an author, as the build of an author makes one. The copy has its own Solid contexts, but
// opencode gives the same Solid, the same OpenTUI, and the same `usePlugin` to each Plugin.
export async function loadCopy(): Promise<Copy> {
  vi.resetModules();
  vi.doMock('solid-js', () => solid);
  vi.doMock('@opentui/solid', () => openTuiSolid);
  vi.doMock('@opencode/plugin/tui', () => pluginTui);
  const copy = await import('../src/sdk.ts');
  vi.doUnmock('solid-js');
  vi.doUnmock('@opentui/solid');
  vi.doUnmock('@opencode/plugin/tui');
  return copy;
}
