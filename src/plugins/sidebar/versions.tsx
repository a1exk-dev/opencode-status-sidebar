import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import { createWidth } from '../width.ts';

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

export function VersionsFooter(props: { readonly versions: Versions }): JSX.Element {
  const measured = createWidth(Number.POSITIVE_INFINITY);
  return (
    <box width="100%" onSizeChange={measured.onSizeChange}>
      <For each={versionLines(props.versions, measured.width())}>
        {(line): JSX.Element => <text>{line}</text>}
      </For>
    </box>
  );
}
