import { describe, expect, test } from 'vitest';
import type { Message } from '../src/plugins/status-line/turn.ts';
import { addStreamedText, EMPTY_TURN, turnFromMessages } from '../src/plugins/status-line/turn.ts';

const tokens = { input: 1000, output: 40, reasoning: 10, cache: { read: 0, write: 200 } };

const user = (id: string, created: number): Message => ({ id, type: 'user', time: { created } });

const finished = (id: string, created: number): Message => ({
  id,
  type: 'assistant',
  time: { created, firstToken: created + 800, streamed: created + 1800, completed: created + 1900 },
  tokens,
});

const streaming = (id: string, created: number): Message => ({
  id,
  type: 'assistant',
  time: { created, firstToken: created + 500 },
});

describe('turnFromMessages', () => {
  test('gives an idle turn with no steps for no messages', () => {
    expect(turnFromMessages([])).toEqual(EMPTY_TURN);
  });

  test('takes only the assistant messages after the last user message', () => {
    const turn = turnFromMessages([
      user('u1', 0),
      finished('a1', 10),
      user('u2', 5000),
      finished('a2', 5010),
      finished('a3', 7000),
    ]);
    expect(turn.steps.map((step) => step.id)).toEqual(['a2', 'a3']);
    expect(turn.steps[0]).toEqual({
      id: 'a2',
      created: 5010,
      firstToken: 5810,
      streamed: 6810,
      tokens,
      chars: 0,
    });
  });

  test('is running when the last assistant message has no completed time', () => {
    const turn = turnFromMessages([user('u1', 0), finished('a1', 10), streaming('a2', 3000)]);
    expect(turn.running).toBe(true);
  });

  test('is not running when the last assistant message has a completed time', () => {
    expect(turnFromMessages([user('u1', 0), finished('a1', 10)]).running).toBe(false);
  });

  test('is not running when an idle message comes after the last assistant message', () => {
    const turn = turnFromMessages([
      user('u1', 0),
      streaming('a1', 10),
      { id: 'i1', type: 'idle', time: { created: 900 } },
    ]);
    expect(turn.running).toBe(false);
  });

  test('keeps the streamed text length of each step from the previous turn', () => {
    const previous = addStreamedText(turnFromMessages([user('u1', 0), streaming('a1', 10)]), {
      assistantMessageID: 'a1',
      delta: 'hello',
    });
    const next = turnFromMessages([user('u1', 0), finished('a1', 10)], previous);
    expect(next.steps[0]?.chars).toBe(5);
  });
});

describe('addStreamedText', () => {
  test('adds the delta length to the step of the event', () => {
    const turn = turnFromMessages([user('u1', 0), finished('a1', 10), streaming('a2', 3000)]);
    const next = addStreamedText(
      addStreamedText(turn, { assistantMessageID: 'a2', delta: 'abcd' }),
      {
        assistantMessageID: 'a2',
        delta: 'ef',
      },
    );
    expect(next.steps.map((step) => step.chars)).toEqual([0, 6]);
  });

  test('ignores an event of a message that is not in the turn', () => {
    const turn = turnFromMessages([user('u1', 0), streaming('a1', 10)]);
    expect(addStreamedText(turn, { assistantMessageID: 'other', delta: 'abc' })).toEqual(turn);
  });
});
