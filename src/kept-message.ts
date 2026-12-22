import type { SessionMessage, ToolCall } from './host.ts';
import { TODO_TOOL } from './rpc.ts';
import { folderLineOf, SKILL_TOOL } from './skill-text.ts';
import { SUBAGENT_TOOL } from './subagent-tool.ts';

type StartedState = Exclude<ToolCall['state'], { readonly status: 'streaming' }>;
type Values = StartedState['input'];
type Fields = { readonly input: ReadonlyArray<string>; readonly metadata: ReadonlyArray<string> };

const NO_FIELDS: Fields = { input: [], metadata: [] };

// The fields that the Sidebar plugins read from the calls of each tool. A call of a different tool keeps no field. A Sidebar
// plugin that reads a new field must add the field here, or the field is absent in the older messages.
const READ_FIELDS: ReadonlyMap<string, Fields> = new Map([
  [TODO_TOOL, { input: ['todos'], metadata: [] }],
  [SKILL_TOOL, { input: ['id'], metadata: ['name', 'directory'] }],
  [SUBAGENT_TOOL, { input: ['agent'], metadata: ['sessionID'] }],
]);

const pick = (values: Values | undefined, keys: ReadonlyArray<string>): Values =>
  Object.fromEntries(Object.entries(values ?? {}).filter(([key]) => keys.includes(key)));

function keptCall({ type, name, time, state }: ToolCall): ToolCall {
  const fields = READ_FIELDS.get(name) ?? NO_FIELDS;
  return {
    type,
    name,
    time: { created: time.created },
    state:
      state.status === 'streaming'
        ? { status: state.status }
        : {
            status: state.status,
            input: pick(state.input, fields.input),
            metadata: pick(state.metadata, fields.metadata),
          },
  };
}

// A copy of a message with only the fields that the Plugin reads. The Plugin keeps the full history of a session, and the
// results of the tools and the texts of the skills take most of the memory.
export function keptMessage(message: SessionMessage): SessionMessage {
  const { id } = message;
  switch (message.type) {
    case 'assistant': {
      const { type, model, tokens, time, content } = message;
      return {
        id,
        type,
        model,
        tokens,
        time: {
          created: time.created,
          firstToken: time.firstToken,
          streamed: time.streamed,
          completed: time.completed,
        },
        content: content.map((part) =>
          part.type === 'tool' ? keptCall(part) : { type: part.type },
        ),
      };
    }
    case 'user':
      return {
        id,
        type: message.type,
        time: { created: message.time.created },
        skills: message.skills?.map((skill) => ({
          id: skill.id,
          name: skill.name,
          text: folderLineOf(skill.text),
        })),
      };
    case 'skill':
      return {
        id,
        type: message.type,
        time: { created: message.time.created },
        skill: message.skill,
        name: message.name,
        text: folderLineOf(message.text),
      };
    case 'compaction':
      return { id, type: message.type, status: message.status };
    default:
      return { id, type: message.type };
  }
}
