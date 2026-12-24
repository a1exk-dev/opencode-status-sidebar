import type { JSX } from '@opentui/solid';
import { useTheme } from '../../parts/context.ts';
import type { LabelText } from '../../parts/label.ts';
import { ListRow } from '../../parts/list-row.tsx';
import type { Glyph, ItemMark } from '../../parts/mark.tsx';
import type { SidebarTheme } from '../../theme.ts';
import type { ListedSkill, ShownSkill } from './skill-list.ts';
import { sourceGlyph } from './source-glyphs.ts';

const iconOf = ({ source }: ListedSkill, { text }: SidebarTheme): Glyph => ({
  glyph: sourceGlyph(source?.kind),
  color: text.muted,
});

const sourceText = ({ source }: ListedSkill): string => source?.text ?? '';

const markOf = (skill: ShownSkill, theme: SidebarTheme): ItemMark =>
  skill.state === 'used' ? iconOf(skill, theme) : skill.state;

const detailOf = (skill: ShownSkill, theme: SidebarTheme): LabelText =>
  skill.state === 'failed'
    ? { text: 'failed', color: theme.text.feedback.error.base }
    : skill.agent === undefined
      ? sourceText(skill)
      : `@${skill.agent}`;

// A used skill: the icon of its source, its name, and the text of its source. The agent name replaces the text of the source
// when only a subagent used the skill. A load in progress and a failed load have the mark of their state.
export function SkillRow(props: { readonly skill: ShownSkill }): JSX.Element {
  const theme = useTheme();
  return (
    <ListRow
      mark={markOf(props.skill, theme)}
      name={props.skill.name}
      detail={detailOf(props.skill, theme)}
    />
  );
}

// An available skill: the icon of its source, its name, and the text of its source, all in the muted color.
export function AvailableSkillRow(props: { readonly skill: ListedSkill }): JSX.Element {
  const theme = useTheme();
  return (
    <ListRow
      mark={iconOf(props.skill, theme)}
      name={{ text: props.skill.name, color: theme.text.muted }}
      detail={sourceText(props.skill)}
    />
  );
}
