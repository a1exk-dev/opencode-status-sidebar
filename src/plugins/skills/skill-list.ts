import type { Skill } from '../../host.ts';
import type { SessionData } from '../../session-data.ts';
import type { CountedSession } from '../counted-sessions.ts';
import type { Source } from './skill-source.ts';
import { skillSource } from './skill-source.ts';
import type { UsedSkill } from './used-skills.ts';
import { usedSkills } from './used-skills.ts';

// A skill as the user sees it.
export type ListedSkill = {
  readonly id: string;
  readonly name: string;
  // It is undefined while the Plugin does not know the path of the skill.
  readonly source: Source | undefined;
  // It is undefined when the skill list has no description of the skill.
  readonly description: string | undefined;
};

// A used skill as the user sees it.
export type ShownSkill = ListedSkill & Pick<UsedSkill, 'state' | 'agent'>;

export type SkillList = {
  // The used skills, the newest first.
  readonly used: ReadonlyArray<ShownSkill>;
  // The skills that no counted session used, from A to Z. It has no skills while opencode does not have the skill list.
  readonly available: ReadonlyArray<ListedSkill>;
  // The number of the used and the available skills. It is undefined while opencode does not have the skill list.
  readonly total: number | undefined;
};

// The description without the blank rows at its ends. A description with no visible text is no description.
const descriptionOf = (skill: Skill | undefined): string | undefined =>
  skill?.description?.trim() || undefined;

// Joins the used skills of the counted sessions with the skill list of opencode. The skill list can miss a used skill, for example after
// the user removed the skill.
export function readSkillList(
  session: SessionData,
  counted: ReadonlyArray<CountedSession>,
): SkillList {
  const offered = session.skills();
  const offeredByID = new Map(offered?.map((skill) => [skill.id, skill]));
  const folders = { ...session.folders(), session: session.directory() };
  const sourceOf = (path: string | undefined): Source | undefined =>
    path === undefined ? undefined : skillSource(path, folders);
  const used = usedSkills(counted, Array.from(offeredByID.keys())).map(
    ({ id, state, agent, name, folder }): ShownSkill => {
      const entry = offeredByID.get(id);
      return {
        id,
        state,
        agent,
        name: name ?? entry?.name ?? id,
        source: sourceOf(entry?.path ?? folder),
        description: descriptionOf(entry),
      };
    },
  );
  const usedIDs = new Set(used.map(({ id }) => id));
  const available = (offered ?? [])
    .filter(({ id }) => !usedIDs.has(id))
    .map((skill): ListedSkill => ({
      id: skill.id,
      name: skill.name,
      source: sourceOf(skill.path),
      description: descriptionOf(skill),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return { used, available, total: offered && used.length + available.length };
}
