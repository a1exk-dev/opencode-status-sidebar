import type { JSX } from '@opentui/solid';
import { useParts } from '../../parts/context.ts';
import type { Label } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { Glyph, ItemMark } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ListedSkill, ShownSkill } from './skill-list.ts';
import { NO_SOURCE_GLYPH, SOURCE_GLYPHS } from './source-glyphs.ts';

const iconOf = ({ source }: ListedSkill, { text }: SidebarTheme): Glyph => ({
  glyph: source === undefined ? NO_SOURCE_GLYPH : SOURCE_GLYPHS[source.kind],
  color: text.muted,
});

const sourceText = ({ source }: ListedSkill, { text }: SidebarTheme): Label => ({
  text: source?.text ?? '',
  color: text.muted,
});

const markOf = (skill: ShownSkill, theme: SidebarTheme): ItemMark =>
  skill.state === 'used' ? iconOf(skill, theme) : skill.state;

const detailOf = (skill: ShownSkill, theme: SidebarTheme): Label =>
  skill.state === 'failed'
    ? { text: 'failed', color: theme.text.feedback.error.base }
    : skill.agent === undefined
      ? sourceText(skill, theme)
      : { text: `@${skill.agent}`, color: theme.text.muted };

// A used skill: the icon of its source, its name, and the text of its source. The agent name replaces the text of the source
// when only a subagent used the skill. A load in progress and a failed load have the mark of their state.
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

// An available skill: the icon of its source, its name, and the text of its source, all in the muted color.
export function AvailableSkillRow(props: { readonly skill: ListedSkill }): JSX.Element {
  const parts = useParts();
  return (
    <ListRow
      mark={iconOf(props.skill, parts.theme)}
      name={{ text: props.skill.name, color: parts.theme.text.muted }}
      detail={sourceText(props.skill, parts.theme)}
    />
  );
}
