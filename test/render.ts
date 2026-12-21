import { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';

// The theme colors of the fake host. The values are not important, but each member has a different color.
export const theme = {
  text: {
    base: RGBA.fromHex('#eeeeee'),
    muted: RGBA.fromHex('#888888'),
    feedback: { warning: { base: RGBA.fromHex('#ffff00') } },
  },
  hue: { accent: { 500: RGBA.fromHex('#ff8800') } },
  border: { base: RGBA.fromHex('#444444') },
};

// Draws the view and gives the text of the frame. The first pass lays out the view and gives each box its
// width. The second pass draws the rows for that width.
export async function drawFrame(
  view: () => JSX.Element,
  size: { readonly width: number; readonly height: number },
): Promise<string> {
  const t = await testRender(view, size);
  await t.renderOnce();
  await t.renderOnce();
  const frame = t.captureCharFrame();
  t.renderer.destroy();
  return frame;
}
