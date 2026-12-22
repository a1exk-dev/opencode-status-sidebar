import type { MouseEvent } from '@opentui/core';
import { useRenderer } from '@opentui/solid';
import { onLeftClick } from './left-click.ts';

// A handler for `onMouseDown` that runs `toggle` for the left button. A second fast click at the same position selects a
// word, so the handler clears the selection.
export function useToggleClick(toggle: () => void): (event: MouseEvent) => void {
  const renderer = useRenderer();
  return onLeftClick(() => {
    toggle();
    renderer.clearSelection();
  });
}
