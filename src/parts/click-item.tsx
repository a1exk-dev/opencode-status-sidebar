import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { useToggleClick } from './toggle-click.ts';

// An item that opens something with a left click. `children` gets `true` while the pointer is on the item, so that the name can
// show it.
export function ClickItem(props: {
  readonly onClick: () => void;
  readonly children: (hover: () => boolean) => JSX.Element;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const onClick = useToggleClick(() => {
    props.onClick();
  });
  return (
    <box
      width="100%"
      onMouseDown={onClick}
      onMouseOver={(): void => {
        setHover(true);
      }}
      onMouseOut={(): void => {
        setHover(false);
      }}
    >
      {props.children(hover)}
    </box>
  );
}
