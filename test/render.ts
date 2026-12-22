import type { CapturedFrame } from '@opentui/core';
import { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';

// The theme colors of the fake host. The values are not important, but each member has a different color.
export const theme = {
  text: {
    base: RGBA.fromHex('#eeeeee'),
    muted: RGBA.fromHex('#888888'),
    faint: RGBA.fromHex('#555555'),
    feedback: {
      success: { base: RGBA.fromHex('#00cc66') },
      warning: { base: RGBA.fromHex('#ddbb00') },
      error: { base: RGBA.fromHex('#dd2222') },
    },
  },
  hue: { accent: { 500: RGBA.fromHex('#ff8800') } },
  border: { base: RGBA.fromHex('#444444') },
};

// The theme colors on the background of a dialog. They are different from the colors of `theme`.
export const dialogTheme = {
  ...theme,
  text: {
    ...theme.text,
    base: RGBA.fromHex('#fefefe'),
    muted: RGBA.fromHex('#989898'),
    feedback: { ...theme.text.feedback, error: { base: RGBA.fromHex('#ed3232') } },
  },
};

type Span = CapturedFrame['lines'][number]['spans'][number];

// The span that covers the cell at a row and a column, or undefined when no span covers the cell.
export function cellSpan(
  lines: CapturedFrame['lines'],
  row: number,
  column: number,
): Span | undefined {
  let start = 0;
  for (const span of lines[row]?.spans ?? []) {
    if (column < start + span.width) {
      return span;
    }
    start += span.width;
  }
  return undefined;
}

// The fg of the cell at a row and a column, or undefined when no span covers the cell.
export function cellColor(
  lines: CapturedFrame['lines'],
  row: number,
  column: number,
): RGBA | undefined {
  return cellSpan(lines, row, column)?.fg;
}

type Size = { readonly width: number; readonly height: number };

// Draws the view and gives the text and the spans of the frame. The first pass lays out the view and gives each
// box its width. The second pass draws the rows for that width. When `change` is given, the helper calls it and then
// draws a third pass, so that a test can see the frame after a change.
async function draw(
  view: () => JSX.Element,
  size: Size,
  change?: () => void,
): Promise<{ readonly frame: string; readonly spans: CapturedFrame['lines'] }> {
  const t = await testRender(view, size);
  await t.renderOnce();
  await t.renderOnce();
  if (change !== undefined) {
    change();
    await t.renderOnce();
  }
  const frame = t.captureCharFrame();
  const spans = t.captureSpans().lines;
  t.renderer.destroy();
  return { frame, spans };
}

// Draws the view and gives the text of the frame.
export async function drawFrame(view: () => JSX.Element, size: Size): Promise<string> {
  return (await draw(view, size)).frame;
}

export type Frame = {
  readonly rows: Array<string>;
  // The fg of the cell at a row and a column, or undefined when no span covers the cell.
  readonly fg: (row: number, column: number) => RGBA | undefined;
};

// Draws the view like `drawFrame`, and also gives the fg of each cell. `change` runs before the last pass.
export async function drawColors(
  view: () => JSX.Element,
  size: Size,
  change?: () => void,
): Promise<Frame> {
  const { frame, spans } = await draw(view, size, change);
  const rows = frame.split('\n').map((row) => row.trimEnd());
  return { rows, fg: (row, column) => cellColor(spans, row, column) };
}
