import type { RGBA } from '@opentui/core';
import type { ItemMark } from '../../parts/mark.tsx';
import type { MarkItem } from '../../parts/tally.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ShownSkill } from './skill-list.ts';
import type { SourceKind } from './skill-source.ts';
import { NO_SOURCE_GLYPH, SOURCE_GLYPHS } from './source-glyphs.ts';

// The sequence of the sources in the folded title row. The skills with no known source are last.
const SEQUENCE: ReadonlyArray<SourceKind | undefined> = [
  'user',
  'project',
  'built-in',
  'mcp',
  'path',
  'url',
  undefined,
];

const sourceMark = (kind: SourceKind | undefined, color: RGBA): ItemMark => ({
  glyph: kind === undefined ? NO_SOURCE_GLYPH : SOURCE_GLYPHS[kind],
  color,
});

// The loads in progress and the failed loads. A skill in one of these states does not count in its source.
function stateItems(skills: ReadonlyArray<ShownSkill>): ReadonlyArray<MarkItem> {
  const count = (state: ShownSkill['state']): number =>
    skills.filter((skill) => skill.state === state).length;
  const moving = count('in-progress');
  return [
    // The 2 forms of a load in progress have 1 count. Its mark moves when opencode works on 1 or more of the loads.
    {
      mark: moving > 0 ? 'in-progress' : 'in-progress-still',
      count: moving + count('in-progress-still'),
    },
    { mark: 'failed', count: count('failed') },
  ];
}

// The items of the folded title row. `items` has a count for each source. `short` has only the total of the sources, for a row
// that is too narrow for `items`.
export function tallyItems(
  skills: ReadonlyArray<ShownSkill>,
  { text }: SidebarTheme,
): { readonly items: ReadonlyArray<MarkItem>; readonly short: ReadonlyArray<MarkItem> } {
  const states = stateItems(skills);
  const used = skills.filter(({ state }) => state === 'used');
  const sources = SEQUENCE.map((kind) => ({
    mark: sourceMark(kind, text.muted),
    count: used.filter(({ source }) => source?.kind === kind).length,
  }));
  const total = { mark: sourceMark(undefined, text.muted), count: used.length };
  return { items: [...states, ...sources], short: [...states, total] };
}
