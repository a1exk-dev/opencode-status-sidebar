import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
import { vi } from 'vitest';
import { start } from '../src/tui.tsx';
import { Pass } from './draw-sidebar.tsx';
import type { fakeHost } from './fake-host.ts';
import { findClaim } from './fake-host.ts';
import { cellColor } from './render.ts';

export type Screen = {
  // Lets each result that is ready arrive, draws the Sidebar, and gives its rows.
  readonly frame: () => Promise<Array<string>>;
  // The fg of a cell in the last frame, or undefined when no span covers the cell.
  readonly fg: (row: number, column: number) => RGBA | undefined;
  readonly click: (x: number, y: number) => Promise<void>;
  // The number of redraws that the Plugin asked for.
  readonly redraws: () => number;
  // Hides the Sidebar or shows it again, as opencode does on a narrow screen.
  readonly show: (shown: boolean) => void;
  // Stops the Plugin.
  readonly release: () => void;
  readonly destroy: () => void;
};

type OpenOptions = {
  readonly sessionID?: () => string;
  readonly width?: number;
};

// Starts the Plugin and draws its claim on `sidebar.content` for the session.
export async function openSidebar(
  { host, claims, draws }: ReturnType<typeof fakeHost>,
  git: Parameters<typeof start>[2],
  { sessionID = () => 'ses_1', width = 30 }: OpenOptions = {},
): Promise<Screen> {
  const release = start(host, Pass, git);
  const [shown, setShown] = createSignal(true);
  const content = findClaim(claims, 'sidebar.content');
  const input = {
    get sessionID(): string {
      return sessionID();
    },
  };
  const t = await testRender(
    (): JSX.Element => <Show when={shown() && draws(content)}>{content.render(input)}</Show>,
    { width, height: 20 },
  );
  const redraw = vi.spyOn(t.renderer, 'requestRender');
  return {
    frame: async () => {
      await new Promise((resolve) => {
        setImmediate(resolve);
      });
      // The first pass gives each box its width. The next pass draws the rows for that width.
      await t.renderOnce();
      await t.renderOnce();
      const rows = t.captureCharFrame().trimEnd().split('\n');
      return rows.map((row) => row.trimEnd());
    },
    fg: (row, column) => cellColor(t.captureSpans().lines, row, column),
    click: async (x, y) => {
      await t.mockMouse.click(x, y);
    },
    redraws: () => redraw.mock.calls.length,
    show: (value) => {
      setShown(value);
    },
    release,
    destroy: () => t.renderer.destroy(),
  };
}
