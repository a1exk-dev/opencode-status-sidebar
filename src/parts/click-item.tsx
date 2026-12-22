import type { MouseEvent } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { onLeftClick } from './left-click.ts';
import { useToggleClick } from './toggle-click.ts';

// An item that opens something with a left click. `children` gets `true` while the pointer is on the item, so that the name can
// show it. An item that opens a dialog must use `release`: opencode closes a dialog when the button goes up outside its box.
export function ClickItem(props: {
  readonly onClick: () => void;
  // The default is `press`.
  readonly opensOn?: 'press' | 'release';
  readonly children: (hover: () => boolean) => JSX.Element;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const renderer = useRenderer();
  const click = useToggleClick(() => {
    props.onClick();
  });
  const [pressed, setPressed] = createSignal(false);
  const press = onLeftClick(() => {
    setPressed(true);
  });
  const release = (event: MouseEvent): void => {
    // The end of a text selection is not a click.
    if (pressed() && !renderer.getSelection()?.getSelectedText()) {
      click(event);
    }
    setPressed(false);
  };
  return (
    <box
      width="100%"
      onMouseDown={(event) => {
        (props.opensOn === 'release' ? press : click)(event);
      }}
      onMouseUp={release}
      onMouseOver={(): void => {
        setHover(true);
      }}
      onMouseOut={(): void => {
        setPressed(false);
        setHover(false);
      }}
    >
      {props.children(hover)}
    </box>
  );
}
