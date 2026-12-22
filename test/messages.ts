import type { Reply, SessionMessage, ToolCall } from '../src/host.ts';

export type Tokens = NonNullable<Reply['tokens']>;

export const tokens = (
  input: number,
  output: number,
  rest: {
    readonly reasoning?: number;
    readonly cacheRead?: number;
    readonly cacheWrite?: number;
  } = {},
): Tokens => ({
  input,
  output,
  reasoning: rest.reasoning ?? 0,
  cache: { read: rest.cacheRead ?? 0, write: rest.cacheWrite ?? 0 },
});

// The model of a reply when a test gives no model.
export const MODEL: Reply['model'] = { id: 'opus', providerID: 'anthropic' };

// One assistant message. The times are in milliseconds.
export const assistant = (
  id: string,
  time: Reply['time'],
  used?: Tokens,
  model: Reply['model'] = MODEL,
): Reply => ({
  id,
  type: 'assistant',
  model,
  time,
  content: [],
  ...(used === undefined ? null : { tokens: used }),
});

// One item of a todo list. A test can give a status that opencode does not know.
export type TodoItem = { readonly content: string; readonly status: string };

// One call of the tool `todowrite`.
export const todoCall = (
  todos: ReadonlyArray<TodoItem>,
  status: ToolCall['state']['status'] = 'completed',
): ToolCall => ({
  type: 'tool',
  name: 'todowrite',
  time: { created: 0 },
  // Like the host, a call that runs and a failed call also have the input.
  state: { status, input: { todos: [...todos] }, metadata: {} },
});

// One call of the tool `skill`. Like the host, only a completed call has the name and the folder of the skill.
export const skillCall = (
  id: string,
  {
    created = 0,
    status = 'completed',
    name = id,
    directory,
  }: {
    readonly created?: number;
    readonly status?: 'running' | 'completed' | 'error';
    readonly name?: string;
    readonly directory?: string;
  } = {},
): ToolCall => ({
  type: 'tool',
  name: 'skill',
  time: { created },
  state: {
    status,
    input: { id },
    metadata: status === 'completed' ? { name, ...(directory && { directory }) } : {},
  },
});

// One call of the tool `subagent`. Like the host, the call has the session of the subagent also while it runs.
export const subagentCall = (
  sessionID: string,
  agent = 'review',
  status: 'running' | 'completed' | 'error' = 'completed',
  created = 0,
): ToolCall => ({
  type: 'tool',
  name: 'subagent',
  time: { created },
  state: { status, input: { agent, prompt: 'Read the code' }, metadata: { sessionID } },
});

// A completed call with `count` pending items.
export const pendingCall = (count: number): ToolCall =>
  todoCall(Array.from({ length: count }, () => ({ content: 'Read', status: 'pending' })));

// A reply with the calls of tools.
export const callReply = (id: string, ...content: Reply['content']): Reply => ({
  ...assistant(id, { created: 0, completed: 1000 }),
  content,
});

// A prompt with attached skills.
export const skillPrompt = (
  id: string,
  created: number,
  ...skills: ReadonlyArray<{ readonly id: string; readonly name: string; readonly text?: string }>
): SessionMessage => ({ id, type: 'user', time: { created }, skills });

export const user = (id = 'msg_user'): SessionMessage => ({
  id,
  type: 'user',
  time: { created: 0 },
});

// opencode adds it when a turn ends. Like the host, only a failed turn has an error, and the error also has other fields.
export const ended = (
  created: number,
  outcome: 'succeeded' | 'failed' | 'interrupted',
  message?: string,
): SessionMessage => {
  const error = { type: 'unknown', message: message ?? '', response: { body: '{}' } };
  return {
    id: `msg_idle_${created}`,
    type: 'idle',
    outcome,
    time: { created },
    ...(message !== undefined && { error }),
  };
};

export const idle = ended(0, 'interrupted');

// A session with 1 reply for each load of a skill. The calls start 1 s after each other.
export const callsOf = (...ids: ReadonlyArray<string>): ReadonlyArray<SessionMessage> => [
  user(),
  ...ids.map((id, index) => callReply(`msg_${index}`, skillCall(id, { created: index * 1000 }))),
];
