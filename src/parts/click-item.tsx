import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useTheme } from './context.ts';
import { useHoverClick } from './hover-click.ts';

// An item that opens something with a left click. The action runs when the button goes up, because opencode closes a dialog when
// the button goes up outside its box. `children` gets a function for the color of the name. It gives the accent color while the
// pointer is on the item, and else the color `base`. The default of `base` is the base color of the theme.
export function ClickItem(props: {
  readonly onClick: () => void;
  readonly children: (nameColor: (base?: RGBA) => RGBA) => JSX.Element;
}): JSX.Element {
  const theme = useTheme();
  const { hover, handlers } = useHoverClick(() => {
    props.onClick();
  });
  return (
    <box width="100%" {...handlers}>
      {props.children((base = theme.text.base) => (hover() ? theme.hue.accent[500] : base))}
    </box>
  );
}
