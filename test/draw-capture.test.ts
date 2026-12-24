import { describe, expect, test } from 'vitest';
import { drawCapture } from '../scripts/images/draw-capture.ts';

describe('drawCapture', () => {
  test('gives the size of the terminal with its margin', () => {
    const { width, height } = drawCapture([], { columns: 122, rows: 52 });
    expect([width, height]).toEqual([1053, 964]);
  });

  test('draws text with its style and encodes HTML', () => {
    const { html } = drawCapture(
      [{ x: 0, y: 0, text: '<', style: { color: 'rgb(1,2,3)', bold: true } }],
      { columns: 1, rows: 1 },
    );
    expect(html).toMatch(/<text [^>]*fill="rgb\(1,2,3\)"[^>]*font-weight="700"[^>]*>&lt;<\/text>/);
  });

  test('changes the 2 colors of a reverse cell', () => {
    const { html } = drawCapture(
      [
        {
          x: 0,
          y: 0,
          text: 'a',
          style: { color: 'rgb(1,2,3)', background: 'rgb(4,5,6)', reverse: true },
        },
      ],
      { columns: 1, rows: 1 },
    );
    expect(html).toMatch(/<rect [^>]*fill="rgb\(1,2,3\)"/);
    expect(html).toMatch(/<text [^>]*fill="rgb\(4,5,6\)"/);
  });

  test('fills the page with the background of the most cells', () => {
    const { html } = drawCapture(
      ['rgb(1,1,1)', 'rgb(2,2,2)', 'rgb(2,2,2)'].map((background, x) => ({
        x,
        y: 0,
        text: ' ',
        style: { background },
      })),
      { columns: 3, rows: 1 },
    );
    expect(html).toContain('background:rgb(2,2,2)');
  });

  test('draws a block character as a shape, so that no gap shows between 2 rows', () => {
    const { html } = drawCapture([{ x: 0, y: 0, text: '█', style: { color: 'rgb(1,2,3)' } }], {
      columns: 1,
      rows: 1,
    });
    expect(html).toMatch(/<rect [^>]*fill="rgb\(1,2,3\)"/);
    expect(html).not.toContain('<text');
  });
});
