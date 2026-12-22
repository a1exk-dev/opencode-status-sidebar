import type { RGBA } from '@opentui/core';
import type { MouseButton } from '@opentui/core/testing';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import type { SidebarPlugin } from '../src/plugins/plugin.ts';
import type { Folded } from '../src/sidebar/rows.ts';
import { Sidebar } from '../src/sidebar/sidebar.tsx';
import { cellColor, theme } from './render.ts';

export function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

// A body with one row of text.
export function body(text: string): () => JSX.Element {
  return function Body(): JSX.Element {
    return <text>{text}</text>;
  };
}

export type Draw = {
  // Draws the Sidebar and gives its rows.
  readonly frame: () => Promise<Array<string>>;
  // The fg of a cell in the last frame, or undefined when no span covers the cell.
  readonly fg: (row: number, column: number) => RGBA | undefined;
  // A left click, or a click with a different button.
  readonly click: (x: number, y: number, button?: MouseButton) => Promise<void>;
  readonly destroy: () => void;
};

// Draws the Sidebar with stub Sidebar plugins.
export async function drawSidebar(
  plugins: ReadonlyArray<SidebarPlugin>,
  folded: () => Folded = () => ({}),
  onToggle: (id: string, next: boolean) => void = () => undefined,
): Promise<Draw> {
  const t = await testRender(
    (): JSX.Element => (
      <Sidebar
        plugins={plugins}
        folded={folded}
        onToggle={onToggle}
        theme={theme}
        provider={Pass}
      />
    ),
    { width: 30, height: 12 },
  );
  const frame = async (): Promise<Array<string>> => {
    // The first pass lays out the rows and gives each rule its width. The next pass draws the rules.
    await t.renderOnce();
    await t.renderOnce();
    return t
      .captureCharFrame()
      .trimEnd()
      .split('\n')
      .map((row) => row.trimEnd());
  };
  const click = async (x: number, y: number, button?: MouseButton): Promise<void> => {
    await t.mockMouse.click(x, y, button);
  };
  return {
    frame,
    fg: (row, column) => cellColor(t.captureSpans().lines, row, column),
    click,
    destroy: () => t.renderer.destroy(),
  };
}
