import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import { createWidth } from '../width.ts';

export type Versions = {
  readonly opencode: string;
  readonly opencodeTui: string;
};

// The labels use `muted`, the versions and the Theme name use `base`, and the separator uses `faint`.
export type Tone = 'base' | 'muted' | 'faint';

export type FooterColors = Readonly<Record<Tone, RGBA>>;

export type Segment = { readonly text: string; readonly tone: Tone };

export type Line = ReadonlyArray<Segment>;

const SEPARATOR: Segment = { text: ' │ ', tone: 'faint' };

const lineWidth = (line: Line): number =>
  line.reduce((sum, segment) => sum + segment.text.length, 0);

// 1 row when the row fits the width, else 1 row for each version. The Theme name stays with the
// opencode-tui version.
export function versionLines(versions: Versions, themeName: string, width: number): Array<Line> {
  const opencode: Line = [
    { text: 'opencode: ', tone: 'muted' },
    { text: versions.opencode, tone: 'base' },
  ];
  const opencodeTui: Line = [
    { text: 'opencode-tui: ', tone: 'muted' },
    { text: `${versions.opencodeTui}, ${themeName}`, tone: 'base' },
  ];
  const row: Line = [...opencode, SEPARATOR, ...opencodeTui];
  return lineWidth(row) <= width ? [row] : [opencode, opencodeTui];
}

export function VersionsFooter(props: {
  readonly versions: Versions;
  readonly themeName: string;
  readonly colors: FooterColors;
}): JSX.Element {
  const measured = createWidth(Number.POSITIVE_INFINITY);
  return (
    <box width="100%" onSizeChange={measured.onSizeChange}>
      <For each={versionLines(props.versions, props.themeName, measured.width())}>
        {(line): JSX.Element => (
          <box flexDirection="row">
            <For each={line}>
              {(segment): JSX.Element => (
                <text wrapMode="none" fg={props.colors[segment.tone]}>
                  {segment.text}
                </text>
              )}
            </For>
          </box>
        )}
      </For>
    </box>
  );
}
