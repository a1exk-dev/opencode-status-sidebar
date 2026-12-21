import type { BoxRenderable } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal, For } from 'solid-js';

export type Versions = {
  readonly opencode: string;
  readonly opencodeTui: string;
};

// 1 row when the row fits the width, else 1 row for each version.
export function versionLines(versions: Versions, width: number): Array<string> {
  const parts = [`opencode: ${versions.opencode}`, `opencode-tui: ${versions.opencodeTui}`];
  const row = parts.join(' │ ');
  return row.length <= width ? [row] : parts;
}

// The footer measures its own width, because the host gives no width to a sidebar claim.
export function VersionsFooter(props: { readonly versions: Versions }): JSX.Element {
  const [width, setWidth] = createSignal(Number.POSITIVE_INFINITY);
  return (
    <box
      width="100%"
      onSizeChange={function (this: BoxRenderable): void {
        setWidth(this.width);
      }}
    >
      <For each={versionLines(props.versions, width())}>
        {(line): JSX.Element => <text>{line}</text>}
      </For>
    </box>
  );
}
