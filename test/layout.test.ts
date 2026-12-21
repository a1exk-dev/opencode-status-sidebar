import { describe, expect, test } from 'vitest';
import type { Line } from '../src/plugins/status-line/layout.ts';
import {
  buildLine,
  fitLine,
  formatKey,
  formatRate,
  lineWidth,
} from '../src/plugins/status-line/layout.ts';

const keys = { interrupt: 'esc', commands: 'ctrl+p' };

const running = buildLine({ ttft: 800, pp: 1200, tg: 48.3, estimate: true }, true, keys, false);
const idle = buildLine({ ttft: 800, pp: 1200, tg: 52, estimate: false }, false, keys, false);

const ids = (line: Line): Array<string> => [
  ...line.stats.map((stat) => stat.id),
  ...(line.spinner ? ['spinner'] : []),
  ...line.hints.map((hint) => hint.id),
];

describe('buildLine', () => {
  test('gives the stats, the spinner, and the interrupt hint while the reply runs', () => {
    expect(running).toEqual({
      stats: [
        { id: 'ttft', label: 'TTFT', value: '0.8s' },
        { id: 'pp', label: 'PP', value: '1.2k t/s' },
        { id: 'tg', label: 'TG', value: '~48 t/s' },
      ],
      spinner: true,
      hints: [{ id: 'interrupt', key: 'esc', action: 'interrupt', armed: false }],
    });
  });

  test('gives the stats and only the commands hint when the session is idle', () => {
    expect(idle.spinner).toBe(false);
    expect(idle.hints).toEqual([
      { id: 'commands', key: 'ctrl+p', action: 'commands', armed: false },
    ]);
    expect(idle.stats[2]).toEqual({ id: 'tg', label: 'TG', value: '52 t/s' });
  });

  test('gives the armed interrupt hint after the first press of the interrupt key', () => {
    const armed = buildLine({ estimate: true }, true, keys, true);
    expect(armed.hints).toEqual([
      { id: 'interrupt', key: 'esc', action: 'again to interrupt', armed: true },
    ]);
  });

  test('shows a dash for a value that the turn does not have', () => {
    const line = buildLine({ estimate: false }, false, keys, false);
    expect(line.stats.map((stat) => stat.value)).toEqual(['-', '-', '-']);
  });

  test('gives no hint for a command with no key', () => {
    expect(
      buildLine({ estimate: true }, true, { interrupt: '', commands: '' }, false).hints,
    ).toEqual([]);
  });
});

describe('formatKey', () => {
  test.each([
    ['escape', 'esc'],
    ['ctrl+escape', 'ctrl+esc'],
    ['ctrl+p', 'ctrl+p'],
    ['', ''],
  ])('gives %s as %s', (shortcut, text) => {
    expect(formatKey(shortcut)).toBe(text);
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
  test('keeps all items when the line fits', () => {
    expect(lineWidth(idle)).toBe(51);
    expect(ids(fitLine(idle, 51))).toEqual(['ttft', 'pp', 'tg', 'commands']);
  });

  test('drops the commands hint first, then PP, then TTFT', () => {
    expect(ids(fitLine(idle, 50))).toEqual(['ttft', 'pp', 'tg']);
    expect(ids(fitLine(idle, 34))).toEqual(['ttft', 'tg']);
    expect(ids(fitLine(idle, 20))).toEqual(['tg']);
  });

  test('never drops TG and the spinner', () => {
    expect(lineWidth(running)).toBe(52);
    expect(ids(fitLine(running, 51))).toEqual(['ttft', 'tg', 'spinner', 'interrupt']);
    expect(ids(fitLine(running, 37))).toEqual(['tg', 'spinner', 'interrupt']);
    expect(ids(fitLine(running, 5))).toEqual(['tg', 'spinner', 'interrupt']);
    expect(ids(fitLine(idle, 1))).toEqual(['tg']);
  });
});
