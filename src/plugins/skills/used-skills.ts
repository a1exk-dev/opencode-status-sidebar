import type { SessionMessage, ToolCall } from '../../host.ts';
import type { CountedSession } from '../counted-sessions.ts';
import { idOfAddress } from './skill-source.ts';

// The state of a load, and of a skill with all its loads. `in-progress-still` is a load in progress while opencode does not
// work in the session of the load.
export type SkillState = 'in-progress' | 'in-progress-still' | 'used' | 'failed';

// The states of 1 or more loads can be different. The first of these states is the state of the skill.
const SEQUENCE: ReadonlyArray<SkillState> = ['in-progress', 'in-progress-still', 'used', 'failed'];

// One load of a skill.
type Load = {
  readonly id: string;
  readonly state: SkillState;
  // The name and the folder. A load that runs and a failed load have neither.
  readonly name?: string | undefined;
  readonly folder?: string | undefined;
  readonly created: number;
};

// A skill that the counted sessions used.
export type UsedSkill = {
  readonly id: string;
  readonly state: SkillState;
  readonly name?: string | undefined;
  readonly folder?: string | undefined;
};

const SKILL_TOOL = 'skill';
// The line that opencode writes after the instructions of a skill.
const FOLDER_LINE = /^Base directory for this skill: (.+)$/gm;

// The model and the server give the values, so each value can have any type.
const textOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

// Gives no load when there is no correct ID. The folder of an MCP skill or a built-in skill is its address, which has the
// correct ID. A call can name an MCP skill by its address on the server, and then the given ID is a different one.
function loadOf(given: {
  readonly id: unknown;
  readonly name?: unknown;
  readonly folder?: unknown;
  readonly state: SkillState;
  readonly created: number;
}): ReadonlyArray<Load> {
  const folder = textOf(given.folder);
  const id = textOf(folder && idOfAddress(folder)) ?? textOf(given.id);
  return id === undefined
    ? []
    : [{ id, name: textOf(given.name), folder, state: given.state, created: given.created }];
}

function callState(status: 'running' | 'completed' | 'error', running: boolean): SkillState {
  switch (status) {
    case 'running':
      return running ? 'in-progress' : 'in-progress-still';
    case 'completed':
      return 'used';
    case 'error':
      return 'failed';
  }
}

// While a call streams, the model writes its input, so the call has no ID.
function callLoads({ name, time, state }: ToolCall, running: boolean): ReadonlyArray<Load> {
  if (name !== SKILL_TOOL || state.status === 'streaming') {
    return [];
  }
  return loadOf({
    id: state.input['id'],
    name: state.metadata?.['name'],
    folder: state.metadata?.['directory'],
    state: callState(state.status, running),
    created: time.created,
  });
}

// The folder in the text of a skill. The instructions can have the same line, so the last line counts.
const folderIn = (text: string | undefined): string | undefined =>
  Array.from((text ?? '').matchAll(FOLDER_LINE)).at(-1)?.[1];

// A message has a skill in 3 places: a call of the agent, a prompt of the user, and a message with the type `skill`.
function messageLoads(message: SessionMessage, running: boolean): ReadonlyArray<Load> {
  switch (message.type) {
    case 'assistant':
      return message.content.flatMap((part) =>
        part.type === 'tool' ? callLoads(part, running) : [],
      );
    case 'user':
      return (message.skills ?? []).flatMap(({ id, name, text }) =>
        loadOf({ id, name, folder: folderIn(text), state: 'used', created: message.time.created }),
      );
    case 'skill':
      return loadOf({
        id: message.skill,
        name: message.name,
        folder: folderIn(message.text),
        state: 'used',
        created: message.time.created,
      });
    default:
      return [];
  }
}

const loadsOf = ({ messages, running }: CountedSession): ReadonlyArray<Load> =>
  messages.flatMap((message) => messageLoads(message, running));

// The skill of all its loads, which go from old to new. The newest name and folder are the current ones.
const usedSkill = ([id, loads]: readonly [string, ReadonlyArray<Load>]): UsedSkill => ({
  id,
  state: SEQUENCE.find((state) => loads.some((load) => load.state === state)) ?? 'failed',
  name: loads.findLast(({ name }) => name !== undefined)?.name,
  folder: loads.findLast(({ folder }) => folder !== undefined)?.folder,
});

// The used skills of all sessions, with the newest first load at the top. A second load of a skill does not move the skill.
export function usedSkills(sessions: ReadonlyArray<CountedSession>): ReadonlyArray<UsedSkill> {
  // Each session has its own message list, so only the time gives the sequence.
  const loads = sessions.flatMap(loadsOf).toSorted((a, b) => a.created - b.created);
  return Array.from(
    Map.groupBy(loads, ({ id }) => id),
    usedSkill,
  ).toReversed();
}
