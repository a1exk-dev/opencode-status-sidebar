import { describe, expect, test } from 'vitest';
import { turnStats } from '../src/plugins/speed/stats.ts';
import type { Step, Turn } from '../src/plugins/speed/turn.ts';
import { EMPTY_TURN } from '../src/plugins/speed/turn.ts';

// TTFT 800 ms. The prompt has 1000 input tokens and 200 cache write tokens. 50 tokens in 1 s of streaming.
const first: Step = {
  id: 'a1',
  created: 0,
  firstToken: 800,
  streamed: 1800,
  tokens: { input: 1000, output: 40, reasoning: 10, cache: { read: 500, write: 200 } },
  chars: 0,
};

// 50 tokens in 1 s of streaming, after a tool call.
const second: Step = {
  id: 'a2',
  created: 2000,
  firstToken: 2300,
  streamed: 3300,
  tokens: { input: 1300, output: 50, reasoning: 0, cache: { read: 1200, write: 0 } },
  chars: 0,
};

describe('turnStats', () => {
  test('gives no values for a turn with no steps', () => {
    expect(turnStats(EMPTY_TURN, 0)).toEqual({ estimate: false });
  });

  test('gives TTFT and PP from the first step, and TG over all steps, after the turn ends', () => {
    const turn: Turn = { steps: [first, second], hasStart: true, running: false };
    expect(turnStats(turn, 99_999)).toEqual({ ttft: 800, pp: 1500, tg: 50, estimate: false });
  });

  test('gives a TG estimate from the streamed text length while the reply streams', () => {
    // 800 characters are 200 tokens, in the 2 s from the first token to now.
    const streaming: Step = { id: 'a2', created: 2000, firstToken: 2300, chars: 800 };
    const turn: Turn = { steps: [first, streaming], hasStart: true, running: true };
    expect(turnStats(turn, 4300)).toEqual({ ttft: 800, pp: 1500, tg: 250 / 3, estimate: true });
  });

  test('gives no PP before the first step ends', () => {
    const streaming: Step = { id: 'a1', created: 0, firstToken: 500, chars: 400 };
    expect(turnStats({ steps: [streaming], hasStart: true, running: true }, 1500)).toEqual({
      ttft: 500,
      tg: 100,
      estimate: true,
    });
  });

  test('gives no TTFT and no TG before the first token', () => {
    const waiting: Step = { id: 'a1', created: 0, chars: 0 };
    expect(turnStats({ steps: [waiting], hasStart: true, running: true }, 900)).toEqual({
      estimate: true,
    });
  });
});
