import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';

// A text on 1 line. The user cannot select it, so that a drag on a row is not a text selection.
export function Cell(props: {
  readonly text: string;
  readonly color: RGBA;
  readonly bold?: boolean;
}): JSX.Element {
  return (
    <text flexShrink={0} wrapMode="none" selectable={false} fg={props.color}>
      {props.bold ? <b>{props.text}</b> : props.text}
    </text>
  );
}
