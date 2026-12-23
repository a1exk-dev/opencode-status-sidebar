import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { useParts } from './context.ts';
import { useReleaseClick } from './release-click.ts';
import { useToggleClick } from './toggle-click.ts';

// An item that opens something with a left click. `children` gets a function for the color of the name. It gives the accent color while
// the pointer is on the item, and else the color `base`. An item that opens a dialog must use `release`: opencode closes a dialog when the button goes up outside its box.
export function ClickItem(props: {
  readonly onClick: () => void;
  // The default is `press`.
  readonly opensOn?: 'press' | 'release';
  readonly children: (nameColor: (base: RGBA) => RGBA) => JSX.Element;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const parts = useParts();
  const run = (): void => {
    props.onClick();
  };
  const press = useToggleClick(run);
  const release = useReleaseClick(run);
  return (
    <box
      width="100%"
      onMouseDown={(event) => {
        (props.opensOn === 'release' ? release.onMouseDown : press)(event);
      }}
      onMouseUp={release.onMouseUp}
      onMouseOver={(): void => {
        setHover(true);
      }}
      onMouseOut={(): void => {
        release.onMouseOut();
        setHover(false);
      }}
    >
      {props.children((base) => (hover() ? parts.theme.hue.accent[500] : base))}
    </box>
  );
}
