import type { JSX } from '@opentui/solid';
import { vi } from 'vitest';
import type { Internal } from '../src/external/contract.ts';
import type { ListRow as ListRowType } from '../src/parts/list-row.tsx';
import type { Tally as TallyType } from '../src/parts/tally.tsx';

type Copy = {
  readonly ListRow: typeof ListRowType;
  readonly Tally: typeof TallyType;
  // Puts the children into the providers of the copy, as the register function does.
  readonly Inside: (props: {
    readonly internal: Internal;
    readonly children: JSX.Element;
  }) => JSX.Element;
};

// The modules that the test and the Sidebar use. `vi.resetModules` makes a later import load new ones.
const solid = await import('solid-js');
const openTuiSolid = await import('@opentui/solid');

// Loads a second copy of the shared parts, as the build of an author makes one. The copy has its own Solid contexts, but opencode
// gives the same Solid and the same OpenTUI to each Plugin.
export async function loadCopy(): Promise<Copy> {
  vi.resetModules();
  vi.doMock('solid-js', () => solid);
  vi.doMock('@opentui/solid', () => openTuiSolid);
  const { ListRow } = await import('../src/parts/list-row.tsx');
  const { Tally } = await import('../src/parts/tally.tsx');
  const { PartsProvider } = await import('../src/parts/context.ts');
  const { TitleRoomProvider } = await import('../src/parts/title-room.ts');
  vi.doUnmock('solid-js');
  vi.doUnmock('@opentui/solid');
  return {
    ListRow,
    Tally,
    Inside: (props): JSX.Element => (
      <PartsProvider value={props.internal.parts}>
        <TitleRoomProvider value={props.internal.titleRoom}>{props.children}</TitleRoomProvider>
      </PartsProvider>
    ),
  };
}
