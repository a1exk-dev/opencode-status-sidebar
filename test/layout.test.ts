import { describe, expect, test } from 'vitest';
import type { Line } from '../src/plugins/status-line/layout.ts';
import { buildLine, fitLine, formatRate, lineWidth } from '../src/plugins/status-line/layout.ts';

const running = buildLine({ ttft: 800, pp: 1200, tg: 48.3, estimate: true });
const idle = buildLine({ ttft: 800, pp: 1200, tg: 52, estimate: false });

const ids = (line: Line): Array<string> => line.stats.map((stat) => stat.id);

describe('buildLine', () => {
  test('gives TTFT, PP, and the TG estimate while the reply runs', () => {
    expect(running).toEqual({
      stats: [
        { id: 'ttft', label: 'TTFT', value: '0.8s' },
        { id: 'pp', label: 'PP', value: '1.2k t/s' },
        { id: 'tg', label: 'TG', value: '~48 t/s' },
      ],
    });
  });

  test('gives TG with no ~ when the session is idle', () => {
    expect(idle.stats[2]).toEqual({ id: 'tg', label: 'TG', value: '52 t/s' });
  });

  test('shows a dash for a value that the turn does not have', () => {
    const line = buildLine({ estimate: false });
    expect(line.stats.map((stat) => stat.value)).toEqual(['-', '-', '-']);
  });
});

describe('formatRate', () => {
  test.each([
    [48.3, '48'],
    [999.4, '999'],
    [999.6, '1.0k'],
    [1234, '1.2k'],
  ])('gives %d as %s', (rate, text) => {
    expect(formatRate(rate)).toBe(text);
  });
});

describe('fitLine', () => {
  test('keeps all stats when the line fits', () => {
    expect(lineWidth(idle)).toBe(35);
    expect(ids(fitLine(idle, 35))).toEqual(['ttft', 'pp', 'tg']);
  });

  test('drops PP first, then TTFT', () => {
    expect(ids(fitLine(idle, 34))).toEqual(['ttft', 'tg']);
    expect(ids(fitLine(idle, 20))).toEqual(['tg']);
  });

  test('never drops TG', () => {
    expect(ids(fitLine(running, 5))).toEqual(['tg']);
    expect(ids(fitLine(idle, 1))).toEqual(['tg']);
  });
});
