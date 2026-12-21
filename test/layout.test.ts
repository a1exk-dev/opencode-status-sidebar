import { describe, expect, test } from 'vitest';
import type { Stat } from '../src/plugins/status-line/layout.ts';
import {
  fitStats,
  formatRate,
  formatStats,
  minStatsWidth,
  statsWidth,
} from '../src/plugins/status-line/layout.ts';

const running = formatStats({ ttft: 800, pp: 1200, tg: 48.3, estimate: true });
const idle = formatStats({ ttft: 800, pp: 1200, tg: 52, estimate: false });

const ids = (stats: ReadonlyArray<Stat>): Array<string> => stats.map((stat) => stat.id);

describe('formatStats', () => {
  test('gives TTFT, PP, and the TG estimate while the reply runs', () => {
    expect(running).toEqual([
      { id: 'ttft', label: 'TTFT', value: '0.8s' },
      { id: 'pp', label: 'PP', value: '1.2k t/s' },
      { id: 'tg', label: 'TG', value: '~48 t/s' },
    ]);
  });

  test('gives TG with no ~ when the session is idle', () => {
    expect(idle[2]).toEqual({ id: 'tg', label: 'TG', value: '52 t/s' });
  });

  test('shows a dash for a value that the turn does not have', () => {
    const stats = formatStats({ estimate: false });
    expect(stats.map((stat) => stat.value)).toEqual(['-', '-', '-']);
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

describe('fitStats', () => {
  test('keeps all stats when they fit', () => {
    expect(statsWidth(idle)).toBe(35);
    expect(ids(fitStats(idle, 35))).toEqual(['ttft', 'pp', 'tg']);
  });

  test('drops PP first, then TTFT', () => {
    expect(ids(fitStats(idle, 34))).toEqual(['ttft', 'tg']);
    expect(ids(fitStats(idle, 20))).toEqual(['tg']);
  });

  test('never drops TG', () => {
    expect(ids(fitStats(running, 5))).toEqual(['tg']);
    expect(ids(fitStats(idle, 1))).toEqual(['tg']);
  });
});

describe('minStatsWidth', () => {
  test('gives the width of TG alone', () => {
    expect(minStatsWidth(idle)).toBe('TG 52 t/s'.length);
    expect(minStatsWidth(running)).toBe('TG ~48 t/s'.length);
  });
});
