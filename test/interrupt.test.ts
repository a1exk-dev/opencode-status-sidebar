import { describe, expect, test } from 'vitest';
import type { PressCount } from '../src/plugins/status-line/interrupt.ts';
import { NO_PRESSES, press, settle } from '../src/plugins/status-line/interrupt.ts';

const atRun = (now: number): { running: boolean; mode: 'normal'; now: number } => ({
  running: true,
  mode: 'normal',
  now,
});

describe('press', () => {
  test('sets the count to 1 on a press while a reply runs', () => {
    expect(press(NO_PRESSES, atRun(1000)).count).toBe(1);
  });

  test('ignores a press in shell mode', () => {
    expect(press(NO_PRESSES, { running: true, mode: 'shell', now: 1000 }).count).toBe(0);
  });

  test('ignores a press while no reply runs', () => {
    expect(press(NO_PRESSES, { running: false, mode: 'normal', now: 1000 }).count).toBe(0);
  });

  test('sets the count to 0 at a count of 2', () => {
    const once = press(NO_PRESSES, atRun(1000));
    expect(press(once, atRun(2000)).count).toBe(0);
  });

  test('counts a press 5 seconds after the last press as the first press', () => {
    const once = press(NO_PRESSES, atRun(1000));
    expect(press(once, atRun(6000)).count).toBe(1);
  });
});

describe('settle', () => {
  const once: PressCount = press(NO_PRESSES, atRun(1000));

  test('keeps the count before 5 seconds after the last press', () => {
    expect(settle(once, { running: true, now: 5999 }).count).toBe(1);
  });

  test('sets the count to 0 at 5 seconds after the last press', () => {
    expect(settle(once, { running: true, now: 6000 }).count).toBe(0);
  });

  test('sets the count to 0 at 5 seconds after an earlier press, also when a later press counted', () => {
    const stopped = settle(once, { running: false, now: 2000 });
    const again = press(stopped, atRun(3000));
    expect([
      settle(again, { running: true, now: 5999 }).count,
      settle(again, { running: true, now: 6000 }).count,
    ]).toEqual([1, 0]);
  });

  test('sets the count to 0 when the reply stops', () => {
    expect(settle(once, { running: false, now: 1001 }).count).toBe(0);
  });
});
