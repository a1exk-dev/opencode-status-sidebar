import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Mark } from '../src/parts/mark.tsx';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import { fakeGit } from './fake-git.ts';
import { fakeHost, findClaim } from './fake-host.ts';
import { STILL } from './glyphs.ts';
import { drawColors } from './render.ts';

// A stub with only a moving mark keeps this test independent of the Built-in Sidebar plugins.
vi.mock('../src/plugins/builtin-plugins.ts', () => ({
  builtinPlugins: [
    {
      id: 'todo',
      title: 'Todo',
      settings: {},
      create: () => ({ render: (): JSX.Element => <Mark mark="in-progress" /> }),
    },
  ],
}));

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
