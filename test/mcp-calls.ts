import type { Reply, ToolCall } from '../src/host.ts';
import { callReply } from './messages.ts';

type Status = ToolCall['state']['status'];

// One row in `state.metadata.toolCalls` of an `execute` call. The server gives the values, so a test can give a value of each
// type.
export type ExecuteRow = { readonly tool?: string | number | null; readonly status?: string };

// One call of the tool `execute`, with 1 row for each call of a tool in its script.
export const executeCall = (
  rows: ReadonlyArray<ExecuteRow | string | null>,
  status: Status = 'completed',
  created = 0,
): ToolCall => ({
  type: 'tool',
  name: 'execute',
  time: { created },
  state: { status, input: {}, metadata: { toolCalls: [...rows] } },
});

// A completed call of a tool in an `execute` call, for example `github.get_file`.
export const row = (tool: string, status = 'completed'): ExecuteRow => ({ tool, status });

// A call of an MCP tool in a tool part of its own, for example `github_get_file`.
export const ownCall = (name: string, status: Status = 'completed', created = 0): ToolCall => ({
  type: 'tool',
  name,
  time: { created },
  state: { status, input: {}, metadata: {} },
});

// A failed call of its own. The host gives the type `aborted` to a call that the user interrupted.
export const failedCall = (name: string, type: string): ToolCall => ({
  ...ownCall(name),
  state: { status: 'error', input: {}, metadata: {}, error: { type } },
});

// A reply with 1 completed call in `execute` for each tool.
export const executed = (id: string, ...tools: ReadonlyArray<string>): Reply =>
  callReply(id, executeCall(tools.map((tool) => row(tool))));
