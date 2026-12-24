import type { TallyItem } from '../../parts/tally.tsx';
import type { SidebarTheme } from '../../theme.ts';
import { SHELLS_ICON, SUBAGENTS_ICON } from './icons.ts';
import type { WorkList } from './work-list.ts';
import { failedCount, runningCount } from './work-list.ts';

// The items of the folded title row: the moving mark while work runs, the running subagents, the background shells, and the
// failed subagents.
export function tallyItems(list: WorkList, theme: SidebarTheme): ReadonlyArray<TallyItem> {
  const { muted } = theme.text;
  return [
    ...(runningCount(list) > 0 ? [{ mark: 'in-progress' } as const] : []),
    { mark: { glyph: SUBAGENTS_ICON, color: muted }, count: list.subagents.length },
    { mark: { glyph: SHELLS_ICON, color: muted }, count: list.shells.length },
    { mark: 'failed', count: failedCount(list.ended) },
  ];
}
