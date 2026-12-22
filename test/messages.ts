import type { Reply, SessionMessage } from '../src/host.ts';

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
  ...(used === undefined ? null : { tokens: used }),
});

export const user = (id = 'msg_user'): SessionMessage => ({ id, type: 'user' });

// opencode adds it when a turn ends.
export const idle: SessionMessage = { id: 'msg_idle', type: 'idle' };
