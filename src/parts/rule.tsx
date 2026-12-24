import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createWidth } from '../width.ts';

// A rule across the full width. `glyph` has 1 terminal column.
export function Rule(props: { readonly glyph: string; readonly color: RGBA }): JSX.Element {
  const measured = createWidth(0);
  return (
    <box width="100%" onSizeChange={measured.onSizeChange}>
      <text fg={props.color}>{props.glyph.repeat(measured.width())}</text>
    </box>
  );
}
