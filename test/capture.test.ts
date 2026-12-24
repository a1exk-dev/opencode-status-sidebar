import { describe, expect, test } from 'vitest';
import { parseCapture } from '../scripts/images/capture.ts';

const ESC = '\u001B';

describe('parseCapture', () => {
  test('gives the position and the colors of each cell', () => {
    const capture = `${ESC}[38;2;1;2;3m${ESC}[48;2;4;5;6ma${ESC}[39mb${ESC}[0m\nc\n`;
    expect(parseCapture(capture)).toEqual([
      { x: 0, y: 0, text: 'a', style: { color: 'rgb(1,2,3)', background: 'rgb(4,5,6)' } },
      { x: 1, y: 0, text: 'b', style: { background: 'rgb(4,5,6)' } },
      { x: 0, y: 1, text: 'c', style: {} },
    ]);
  });

  test('starts and ends each text style', () => {
    const cells = parseCapture(
      `${ESC}[1;2ma${ESC}[22mb${ESC}[3;4mc${ESC}[23;24md${ESC}[7;9me${ESC}[27;29mf${ESC}[mg`,
    );
    expect(cells.map(({ style }) => style)).toEqual([
      { bold: true, dim: true },
      {},
      { italic: true, underline: true },
      {},
      { reverse: true, strike: true },
      {},
      {},
    ]);
  });

  test('gives 2 columns to a wide character and none to a variation selector', () => {
    expect(parseCapture('⚡a⚙\uFE0Eb').map(({ x, text }) => [x, text])).toEqual([
      [0, '⚡'],
      [2, 'a'],
      [3, '⚙'],
      [4, 'b'],
    ]);
  });

  test('throws for a color that is not an RGB color', () => {
    expect(() => parseCapture(`${ESC}[38;5;12ma`)).toThrow('38;5;12');
    expect(() => parseCapture(`${ESC}[31ma`)).toThrow('31');
  });
});
