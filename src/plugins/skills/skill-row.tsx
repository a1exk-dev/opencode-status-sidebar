import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { ItemMark } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ShownSkill } from './skill-list.ts';
import { NO_SOURCE_GLYPH, SOURCE_GLYPHS } from './source-glyphs.ts';

const markOf = ({ state, source }: ShownSkill, { text }: SidebarTheme): ItemMark =>
  state === 'used'
    ? {
        glyph: source === undefined ? NO_SOURCE_GLYPH : SOURCE_GLYPHS[source.kind],
        color: text.muted,
      }
    : state;

const detailOf = ({ state, source }: ShownSkill, { text }: SidebarTheme): Label =>
  state === 'failed'
    ? { text: 'failed', color: text.feedback.error.base }
    : { text: source?.text ?? '', color: text.muted };

// A used skill: the icon of its source, its name, and the text of its source. A load in progress and a failed load have the
// mark of their state.
export function SkillRow(props: { readonly skill: ShownSkill }): JSX.Element {
  const parts = useParts();
  return (
    <ListRow
      mark={markOf(props.skill, parts.theme)}
      name={{ text: props.skill.name, color: parts.theme.text.base }}
      detail={detailOf(props.skill, parts.theme)}
    />
  );
}
