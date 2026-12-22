import type { JSX } from '@opentui/solid';
import { createMemo } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { Labels } from '../../parts/labels.tsx';
import type { Glyph } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import { createWidth } from '../../width.ts';
import { stripParts } from './strip-parts.ts';
import type { Status } from './todo-list.ts';

const LINES: Readonly<Record<Status, (theme: SidebarTheme) => Glyph>> = {
  completed: ({ text }) => ({ glyph: '━', color: text.feedback.success.base }),
  in_progress: ({ text }) => ({ glyph: '━', color: text.feedback.warning.base }),
  pending: ({ text }) => ({ glyph: '─', color: text.faint }),
  cancelled: ({ text }) => ({ glyph: '─', color: text.faint }),
};

// The progress of the todo list in 1 row of the full width.
export function Strip(props: { readonly statuses: ReadonlyArray<Status> }): JSX.Element {
  const parts = useParts();
  const measured = createWidth(0);
  const strip = createMemo(() => stripParts(props.statuses, measured.width()));
  const labels = (): ReadonlyArray<Label> =>
    strip().parts.map(({ status, columns }) => {
      const { glyph, color } = LINES[status](parts.theme);
      return { text: glyph.repeat(columns), color };
    });
  return (
    <box flexDirection="row" width="100%" height={1} onSizeChange={measured.onSizeChange}>
      <Labels labels={labels()} gap={' '.repeat(strip().gap)} />
    </box>
  );
}
