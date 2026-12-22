import type { MouseEvent } from '@opentui/core';
import { MouseButton } from '@opentui/core';

// A handler for `onMouseDown` that runs `action` only for the left button.
export const onLeftClick =
  (action: () => void) =>
  (event: MouseEvent): void => {
    if (event.button === MouseButton.LEFT) {
      action();
    }
  };
