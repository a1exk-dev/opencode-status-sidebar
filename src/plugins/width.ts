import type { BoxRenderable } from '@opentui/core';
import { createSignal } from 'solid-js';

export type Width = {
  readonly width: () => number;
  // Give it to `onSizeChange` of a box. The box then writes its width to `width`.
  readonly onSizeChange: (this: BoxRenderable) => void;
};

// The host gives no width to a sidebar claim or to the prompt footer, so a box measures its own width.
// `initial` is the width before the first layout.
export function createWidth(initial: number): Width {
  const [width, setWidth] = createSignal(initial);
  return {
    width,
    onSizeChange(this: BoxRenderable): void {
      setWidth(this.width);
    },
  };
}
