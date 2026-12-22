import type { BoxRenderable, RGBA } from '@opentui/core';
import { TextAttributes } from '@opentui/core';
import type { MouseButton } from '@opentui/core/testing';
import { ManualClock } from '@opentui/core/testing';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import { createSignal, Show } from 'solid-js';
import { vi } from 'vitest';
import { start } from '../src/tui.tsx';
import { createAdvance, Pass } from './draw-sidebar.tsx';
import type { fakeHost } from './fake-host.ts';
import { findClaim } from './fake-host.ts';
import { cellColor, cellSpan } from './render.ts';

export type Screen = {
  // Lets each result that is ready arrive, draws the Sidebar, and gives its rows.
  readonly frame: () => Promise<Array<string>>;
  // The fg of a cell in the last frame, or undefined when no span covers the cell.
  readonly fg: (row: number, column: number) => RGBA | undefined;
  // Tells if the cell is bold in the last frame.
  readonly bold: (row: number, column: number) => boolean;
  // The number of rows of the full Sidebar in the last frame, with the blank rows at its end.
  readonly height: () => number;
  // Tells if the cell is struck through in the last frame.
  readonly struck: (row: number, column: number) => boolean;
  // The text that the user selected with the mouse.
  readonly selected: () => string;
  // Clicks with the left button when the test gives no button.
  readonly click: (x: number, y: number, button?: MouseButton) => Promise<void>;
  // Moves the pointer with no button.
  readonly point: (x: number, y: number) => Promise<void>;
  // The number of redraws that the Plugin asked for.
  readonly redraws: () => number;
  // Moves the time of the moving marks and gives the number of frames that the renderer draws in that time.
  readonly advance: (ms: number) => Promise<number>;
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
  let area: BoxRenderable | undefined;
  const clock = new ManualClock();
  const t = await testRender(
    (): JSX.Element => (
      <box
        flexShrink={0}
        ref={(box: BoxRenderable) => {
          area = box;
        }}
      >
        <Show when={shown() && draws(content)}>{content.render(input)}</Show>
      </box>
    ),
    // The full Sidebar has fewer rows.
    { width, height: 80, clock },
  );
  const hasAttribute = (row: number, column: number, attribute: number): boolean => {
    const span = cellSpan(t.captureSpans().lines, row, column);
    return span !== undefined && (span.attributes & attribute) !== 0;
  };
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
    bold: (row, column) => hasAttribute(row, column, TextAttributes.BOLD),
    struck: (row, column) => hasAttribute(row, column, TextAttributes.STRIKETHROUGH),
    selected: () => t.renderer.getSelection()?.getSelectedText() ?? '',
    height: () => area?.height ?? 0,
    click: async (x, y, button) => {
      await t.mockMouse.click(x, y, button);
    },
    point: async (x, y) => {
      await t.mockMouse.moveTo(x, y);
    },
    redraws: () => redraw.mock.calls.length,
    advance: createAdvance(t.renderer, clock),
    show: (value) => {
      setShown(value);
    },
    release,
    destroy: () => t.renderer.destroy(),
  };
}

// The rule below the Header, and the rule between 2 Sidebar plugins.
const HEADER_RULE = /^═+$/;
const RULE = /^─+$/;

// The Built-in Sidebar plugins in the sequence of the Sidebar.
const SEQUENCE = ['Context', 'Speed', 'Todo', 'Skills', 'MCP', 'Agents & shells'] as const;

// Gives only the rows of one Sidebar plugin. Row 0 of `frame`, `fg`, `bold`, `struck`, `click`, and `point` is its title row. `height`
// counts the rows from the title row to the next rule or to the end of the Sidebar. The position comes from the last frame, so call `frame`
// before the other functions.
export function onlyPlugin(screen: Screen, title: (typeof SEQUENCE)[number]): Screen {
  let top = 0;
  let end: number | undefined;
  return {
    ...screen,
    frame: async () => {
      const rows = await screen.frame();
      // A narrow title row does not show the title, so the rules give the position. A blank row follows the Header rule.
      const starts = [
        rows.findIndex((row) => HEADER_RULE.test(row)) + 2,
        ...rows.flatMap((row, index) => (RULE.test(row) ? [index + 1] : [])),
      ];
      const position = SEQUENCE.indexOf(title);
      const start = starts[position];
      if (start === undefined) {
        throw new Error(`The Sidebar does not show ${title}.`);
      }
      top = start;
      const next = starts[position + 1];
      end = next === undefined ? undefined : next - 1;
      const own = rows.slice(top, end);
      // An expanded Sidebar plugin has a blank row before the rule.
      return own.at(-1) === '' ? own.slice(0, -1) : own;
    },
    fg: (row, column) => screen.fg(row + top, column),
    bold: (row, column) => screen.bold(row + top, column),
    struck: (row, column) => screen.struck(row + top, column),
    height: () => (end ?? screen.height()) - top,
    click: async (x, y, button) => {
      await screen.click(x, y + top, button);
    },
    point: async (x, y) => {
      await screen.point(x, y + top);
    },
  };
}
