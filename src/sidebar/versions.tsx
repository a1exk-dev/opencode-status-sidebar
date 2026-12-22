import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import { createWidth } from '../width.ts';

export type Versions = {
  readonly opencode: string;
  readonly statusSidebar: string;
};

// The labels use `muted`, the versions and the Theme name use `base`, and the separator uses `faint`.
type FooterTone = 'base' | 'muted' | 'faint';

// The members of the opencode theme that the versions footer reads.
export type FooterTheme = { readonly text: Readonly<Record<FooterTone, RGBA>> };

type FooterSegment = { readonly text: string; readonly tone: FooterTone };

export type FooterLine = ReadonlyArray<FooterSegment>;

// The Plugin has only one Theme. This Theme takes each color from the current opencode theme.
const THEME_NAME = 'inherit';

const SEPARATOR: FooterSegment = { text: ' │ ', tone: 'faint' };

const lineWidth = (line: FooterLine): number =>
  line.reduce((sum, segment) => sum + segment.text.length, 0);

// 1 row when the row fits the width, else 1 row for each version. The Theme name stays with the
// opencode-status-sidebar version. The label is `status-sidebar`, because the full name does not fit the 38 columns
// of the opencode sidebar footer.
export function versionLines(versions: Versions, width: number): Array<FooterLine> {
  const opencode: FooterLine = [
    { text: 'opencode: ', tone: 'muted' },
    { text: versions.opencode, tone: 'base' },
  ];
  const statusSidebar: FooterLine = [
    { text: 'status-sidebar: ', tone: 'muted' },
    { text: `${versions.statusSidebar}, ${THEME_NAME}`, tone: 'base' },
  ];
  const row: FooterLine = [...opencode, SEPARATOR, ...statusSidebar];
  return lineWidth(row) <= width ? [row] : [opencode, statusSidebar];
}

// The footer reads each color from `theme` when it draws, so a change of the opencode theme changes the colors.
export function VersionsFooter(props: {
  readonly versions: Versions;
  readonly theme: FooterTheme;
}): JSX.Element {
  const measured = createWidth(Number.POSITIVE_INFINITY);
  return (
    <box width="100%" onSizeChange={measured.onSizeChange}>
      <For each={versionLines(props.versions, measured.width())}>
        {(line): JSX.Element => (
          <box flexDirection="row">
            <For each={line}>
              {(segment): JSX.Element => (
                <text wrapMode="none" fg={props.theme.text[segment.tone]}>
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
