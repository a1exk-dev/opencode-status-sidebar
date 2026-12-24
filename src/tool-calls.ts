import type { Reply, ToolCall } from './host.ts';
import { isText } from './is-text.ts';
import { TODO_TOOL } from './rpc.ts';

// The state of a call that is no longer streaming.
export type StartedState = Exclude<ToolCall['state'], { readonly status: 'streaming' }>;
type Values = StartedState['input'];

// The tools of opencode whose calls the Plugin reads, each with the fields that it reads. `readCall` gives only these fields,
// and the Plugin keeps only these fields of the older messages. `keepRunning` tells if a call that runs stays in a kept message.
const READ_TOOLS = {
  // Writes the todo list.
  todo: { name: TODO_TOOL, input: ['todos'], metadata: [], keepRunning: true },
  // Loads a skill.
  skill: { name: 'skill', input: ['id'], metadata: ['name', 'directory'], keepRunning: false },
  // Starts a subagent or continues it. A running call gives the subagent, whose own calls count.
  subagent: { name: 'subagent', input: ['agent'], metadata: ['sessionID'], keepRunning: true },
  // Runs a script of the model. By default, the model calls the MCP tools only in such a script. `executeRows` reads the calls.
  // The rows that ended stay in a call that runs.
  execute: { name: 'execute', input: [], metadata: ['toolCalls'], keepRunning: true },
} as const;

type ReadTool = keyof typeof READ_TOOLS;

const readTool = (name: string): (typeof READ_TOOLS)[ReadTool] | undefined =>
  Object.values(READ_TOOLS).find((tool) => tool.name === name);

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

// A call of a tool in the script of an `execute` call. `status` is empty when the server gives no text.
export type ExecuteRow = { readonly tool: string; readonly status: string };

// The rows of the metadata of an `execute` call. The server gives the metadata, so each value can have any type. A row with no
// tool name is not in the result.
function readRows(toolCalls: unknown): ReadonlyArray<ExecuteRow> {
  const rows: ReadonlyArray<unknown> = Array.isArray(toolCalls) ? toolCalls : [];
  return rows.flatMap((row) =>
    typeof row === 'object' && row !== null && 'tool' in row && isText(row.tool)
      ? [
          {
            tool: row.tool,
            status: 'status' in row && isText(row.status) ? row.status : '',
          },
        ]
      : [],
  );
}

// The calls in the script of an `execute` call. It is undefined when `readCall` gives no call.
export function executeRows(part: ToolCall): ReadonlyArray<ExecuteRow> | undefined {
  const call = readCall('execute', part);
  return call && readRows(call.metadata('toolCalls'));
}

// The part of a reply with no call that runs, except a call that `keepRunning` keeps. An `execute` call that runs loses its rows
// that run.
function withoutRunningCall(part: Reply['content'][number]): Reply['content'] {
  if (part.type !== 'tool' || part.state.status !== 'running') {
    return [part];
  }
  const rows = executeRows(part);
  if (rows !== undefined) {
    const toolCalls = rows.filter(({ status }) => status !== 'running');
    return [{ ...part, state: { ...part.state, metadata: { toolCalls } } }];
  }
  return readTool(part.name)?.keepRunning === true ? [part] : [];
}

// The parts of a reply with no load of a skill that runs and no call of an MCP tool that runs. The name of a tool
// does not tell if it is an MCP tool, so each other call that runs also goes.
export const withoutRunningCalls = (content: Reply['content']): Reply['content'] =>
  content.flatMap(withoutRunningCall);

// A copy of a call with only the fields that the Plugin reads.
export function keptCall(part: ToolCall): ToolCall {
  const { type, name, time, state } = part;
  const kept = { type, name, time: { created: time.created } };
  if (state.status === 'streaming') {
    return { ...kept, state: { status: state.status } };
  }
  const tool = readTool(name);
  const rows = executeRows(part);
  const values = {
    input: pick(state.input, tool?.input ?? []),
    // A row can have the input and the metadata of its call, so the copy has new rows.
    metadata:
      rows === undefined ? pick(state.metadata, tool?.metadata ?? []) : { toolCalls: [...rows] },
  };
  return {
    ...kept,
    state:
      state.status === 'error'
        ? {
            status: state.status,
            ...values,
            ...(state.error && { error: { type: state.error.type } }),
          }
        : { status: state.status, ...values },
  };
}
