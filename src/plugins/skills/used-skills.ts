import type { SessionMessage, ToolCall } from '../../host.ts';
import { folderIn, SKILL_TOOL } from '../../skill-text.ts';
import type { CountedSession } from '../counted-sessions.ts';
import { idsOfAddress } from './mcp-address.ts';
import { idOfAddress } from './skill-source.ts';

// The state of a load, and of a skill with all its loads. `in-progress-still` is a load in progress while opencode does not
// work in the session of the load.
export type SkillState = 'in-progress' | 'in-progress-still' | 'used' | 'failed';

// The states of 1 or more loads can be different. The first of these states is the state of the skill.
const SEQUENCE: ReadonlyArray<SkillState> = ['in-progress', 'in-progress-still', 'used', 'failed'];

// One load of a skill in a message.
type FoundLoad = {
  readonly id: string;
  readonly state: SkillState;
  // The name and the folder. A load that runs and a failed load have neither.
  readonly name?: string | undefined;
  readonly folder?: string | undefined;
  readonly created: number;
};

// A load with the session that it is from.
type Load = FoundLoad & {
  // The agent name of the subagent that has the load. It is undefined for a load of the current session.
  readonly agent: string | undefined;
};

// A skill that the counted sessions used.
export type UsedSkill = {
  readonly id: string;
  readonly state: SkillState;
  // The agent name when only subagents used the skill.
  readonly agent: string | undefined;
  readonly name?: string | undefined;
  readonly folder?: string | undefined;
};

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
}): ReadonlyArray<FoundLoad> {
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
function callLoads({ name, time, state }: ToolCall, running: boolean): ReadonlyArray<FoundLoad> {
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

// A message has a skill in 3 places: a call of the agent, a prompt of the user, and a message with the type `skill`.
function messageLoads(message: SessionMessage, running: boolean): ReadonlyArray<FoundLoad> {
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

// The agent of a subagent at the time `created`: the agent of the newest call that started before. When the clocks disagree,
// each call can be later, and the first call then counts.
const agentAt = (calls: CountedSession['calls'], created: number): string | undefined =>
  (calls.findLast((call) => call.created <= created) ?? calls[0])?.agent;

const loadsOf = ({ calls, messages, running }: CountedSession): ReadonlyArray<Load> =>
  messages.flatMap((message) =>
    messageLoads(message, running).map((load) => ({
      ...load,
      agent: agentAt(calls, load.created),
    })),
  );

// The agent name of the first subagent that used a skill, or undefined when the current session also used it. A failed load
// is no use.
function agentOf(loads: ReadonlyArray<Load>): string | undefined {
  const uses = loads.filter(({ state }) => state !== 'failed');
  return uses.some(({ agent }) => agent === undefined) ? undefined : uses[0]?.agent;
}

// The skill of all its loads, which go from old to new. The newest name and folder are the current ones.
const usedSkill = ([id, loads]: readonly [string, ReadonlyArray<Load>]): UsedSkill => ({
  id,
  state: SEQUENCE.find((state) => loads.some((load) => load.state === state)) ?? 'failed',
  agent: agentOf(loads),
  name: loads.findLast(({ name }) => name !== undefined)?.name,
  folder: loads.findLast(({ folder }) => folder !== undefined)?.folder,
});

// The used skills of all sessions, with the newest first load at the top. A second load of a skill does not move the skill.
// `offeredIDs` has the IDs in the skill list of opencode.
export function usedSkills(
  sessions: ReadonlyArray<CountedSession>,
  offeredIDs: ReadonlyArray<string>,
): ReadonlyArray<UsedSkill> {
  // Each session has its own message list, so only the time gives the sequence.
  const found = sessions.flatMap(loadsOf).toSorted((a, b) => a.created - b.created);
  // The skill list can miss a used skill.
  const knownIDs = new Set([...offeredIDs, ...found.map(({ id }) => id)]);
  // A call that runs and a failed call have no folder, so the address in the call gives the ID.
  const loads = found.map((load) => ({
    ...load,
    id: idsOfAddress(load.id).find((id) => knownIDs.has(id)) ?? load.id,
  }));
  return Array.from(
    Map.groupBy(loads, ({ id }) => id),
    usedSkill,
  ).toReversed();
}
