import type { Reply, ToolCall } from './host.ts';
import { TODO_TOOL } from './rpc.ts';

type StartedState = Exclude<ToolCall['state'], { readonly status: 'streaming' }>;
type Values = StartedState['input'];

// The tools of opencode whose calls the Plugin reads, each with the fields that it reads. `readCall` gives only these fields,
// and the Plugin keeps only these fields of the older messages.
const READ_TOOLS = {
  // Writes the todo list.
  todo: { name: TODO_TOOL, input: ['todos'], metadata: [] },
  // Loads a skill.
  skill: { name: 'skill', input: ['id'], metadata: ['name', 'directory'] },
  // Starts a subagent or continues it.
  subagent: { name: 'subagent', input: ['agent'], metadata: ['sessionID'] },
} as const;

type ReadTool = keyof typeof READ_TOOLS;
type Field<
  Tool extends ReadTool,
  Part extends 'input' | 'metadata',
> = (typeof READ_TOOLS)[Tool][Part][number];

// A call that is no longer streaming. The model and the server give the values, so each value can have any type.
export type ReadCall<Tool extends ReadTool> = {
  readonly status: StartedState['status'];
  readonly input: (field: Field<Tool, 'input'>) => Values[string] | undefined;
  readonly metadata: (field: Field<Tool, 'metadata'>) => Values[string] | undefined;
};

// The fields of a call of `tool`. It is undefined for a call of a different tool. It is also undefined while the call streams,
// because the model then writes the input.
export function readCall<Tool extends ReadTool>(
  tool: Tool,
  { name, state }: ToolCall,
): ReadCall<Tool> | undefined {
  if (name !== READ_TOOLS[tool].name || state.status === 'streaming') {
    return undefined;
  }
  const { status, input, metadata } = state;
  return { status, input: (field) => input[field], metadata: (field) => metadata?.[field] };
}

const pick = (values: Values | undefined, fields: ReadonlyArray<string>): Values =>
  Object.fromEntries(Object.entries(values ?? {}).filter(([field]) => fields.includes(field)));

// The parts of a reply with no load of a skill that runs.
export const withoutRunningLoads = (content: Reply['content']): Reply['content'] =>
  content.filter((part) => part.type !== 'tool' || readCall('skill', part)?.status !== 'running');

// A copy of a call with only the fields that the Plugin reads.
export function keptCall({ type, name, time, state }: ToolCall): ToolCall {
  const tool = Object.values(READ_TOOLS).find((one) => one.name === name);
  return {
    type,
    name,
    time: { created: time.created },
    state:
      state.status === 'streaming'
        ? { status: state.status }
        : {
            status: state.status,
            input: pick(state.input, tool?.input ?? []),
            metadata: pick(state.metadata, tool?.metadata ?? []),
          },
  };
}
