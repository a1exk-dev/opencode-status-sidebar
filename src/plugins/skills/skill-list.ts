import type { SessionData } from '../../session-data.ts';
import { countedSessions } from '../counted-sessions.ts';
import type { Source } from './skill-source.ts';
import { skillSource } from './skill-source.ts';
import type { UsedSkill } from './used-skills.ts';
import { usedSkills } from './used-skills.ts';

// A used skill as the user sees it.
export type ShownSkill = Pick<UsedSkill, 'id' | 'state'> & {
  readonly name: string;
  // It is undefined while the Plugin does not know the path of the skill.
  readonly source: Source | undefined;
};

export type SkillList = {
  // The used skills, the newest first.
  readonly used: ReadonlyArray<ShownSkill>;
  // The number of the used and the available skills. It is undefined while opencode does not have the skill list.
  readonly total: number | undefined;
};

// Joins the used skills of the session with the skill list of opencode. The skill list can miss a used skill, for example after
// the user removed the skill.
export function readSkillList(session: SessionData): SkillList {
  const offered = session.skills();
  const offeredByID = new Map(offered?.map((skill) => [skill.id, skill]));
  const folders = { ...session.folders(), session: session.directory() };
  const used = usedSkills(countedSessions(session)).map(
    ({ id, state, name, folder }): ShownSkill => {
      const entry = offeredByID.get(id);
      const path = entry?.path ?? folder;
      return {
        id,
        state,
        name: name ?? entry?.name ?? id,
        source: path === undefined ? undefined : skillSource(path, folders),
      };
    },
  );
  const usedIDs = new Set(used.map(({ id }) => id));
  const available = offered?.filter(({ id }) => !usedIDs.has(id));
  return { used, total: available && used.length + available.length };
}
