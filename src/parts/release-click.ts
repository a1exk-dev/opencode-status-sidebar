import type { MouseEvent } from '@opentui/core';
import { useRenderer } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { onLeftClick } from './left-click.ts';
import { useToggleClick } from './toggle-click.ts';

export type ReleaseClick = {
  readonly onMouseDown: (event: MouseEvent) => void;
  readonly onMouseUp: (event: MouseEvent) => void;
  readonly onMouseOut: () => void;
};

// The handlers of a box that runs `action` when the left button goes up on the box where it went down. The end of a text
// selection is not a click. opencode closes a dialog when the button goes up outside its box, so a click that opens a dialog
// must use these handlers.
export function useReleaseClick(action: () => void): ReleaseClick {
  const renderer = useRenderer();
  const click = useToggleClick(action);
  const [pressed, setPressed] = createSignal(false);
  return {
    onMouseDown: onLeftClick(() => {
      setPressed(true);
    }),
    onMouseUp: (event) => {
      if (pressed() && !renderer.getSelection()?.getSelectedText()) {
        click(event);
      }
      setPressed(false);
    },
    onMouseOut: () => {
      setPressed(false);
    },
  };
}
