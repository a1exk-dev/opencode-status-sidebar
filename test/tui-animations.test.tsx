import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Mark } from '../src/parts/mark.tsx';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import { fakeHost, findClaim } from './fake-host.ts';
import { drawColors } from './render.ts';

// No Built-in Sidebar plugin has a moving mark, so this file gives the entry a stub with a moving mark.
vi.mock('../src/plugins/registry.ts', () => ({
  builtinPlugins: () => [
    { id: 'todo', title: 'Todo', render: (): JSX.Element => <Mark mark="in-progress" /> },
  ],
}));

// The frame that a mark shows when the animations are off.
const STILL = '\u{F0AA3}';

test('stops the moving mark when the title of the opencode command changes', async () => {
  const [title, setTitle] = createSignal('Disable animations');
  const { host, claims } = fakeHost({
    commands: () => [{ id: 'app.toggle.animations', title: title(), run: () => undefined }],
  });
  start(host, Pass, fakeGit().git);
  const content = findClaim(claims, 'sidebar.content');
  const draw = async (change?: () => void): Promise<string | undefined> =>
    (
      await drawColors(
        (): JSX.Element => content.render({ sessionID: 'ses_1' }),
        { width: 30, height: 8 },
        change,
      )
    ).rows[6];
  expect(await draw()).not.toBe(`  ${STILL}`);
  expect(
    await draw(() => {
      setTitle('Enable animations');
    }),
  ).toBe(`  ${STILL}`);
});
