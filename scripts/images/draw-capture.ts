// Draws the cells of a terminal as an HTML page with one SVG.
import type { Cell, CellStyle } from './capture.ts';

export const FONT = 'JetBrainsMono Nerd Font';

export interface TerminalSize {
  readonly columns: number;
  readonly rows: number;
}

export interface Page {
  readonly html: string;
  // The size in CSS pixels.
  readonly width: number;
  readonly height: number;
}

interface Shape {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const FONT_SIZE = 14;
const CELL_WIDTH = FONT_SIZE * 0.6;
const CELL_HEIGHT = Math.round(FONT_SIZE * 1.3);
const BASELINE = CELL_HEIGHT * 0.76;
const MARGIN = FONT_SIZE;
// Neighbor cells overlap a little, because a gap shows as a thin line.
const OVERLAP = 0.4;

const DEFAULT_COLOR = '#eee';
const DEFAULT_BACKGROUND = '#0a0a0a';

// A terminal draws these characters over the full cell, but the font leaves a gap. The numbers are parts of the cell.
const SHAPES: ReadonlyMap<string, Shape> = new Map([
  ['█', { left: 0, top: 0, width: 1, height: 1 }],
  ['▀', { left: 0, top: 0, width: 1, height: 0.5 }],
  ['▌', { left: 0, top: 0, width: 0.5, height: 1 }],
  ['▐', { left: 0.5, top: 0, width: 0.5, height: 1 }],
  ['┃', { left: 0.4, top: 0, width: 0.2, height: 1 }],
  ['╹', { left: 0.4, top: 0, width: 0.2, height: 0.5 }],
  ['━', { left: 0, top: 0.44, width: 1, height: 0.12 }],
  ['─', { left: 0, top: 0.47, width: 1, height: 0.06 }],
  // The blocks from 1/8 to 7/8 of the height.
  ...Array.from('▁▂▃▄▅▆▇', (block, index): [string, Shape] => {
    const height = (index + 1) / 8;
    return [block, { left: 0, top: 1 - height, width: 1, height }];
  }),
]);

const HTML_CODES: ReadonlyMap<string, string> = new Map([
  ['&', '&amp;'],
  ['<', '&lt;'],
]);

function mostUsedBackground(cells: ReadonlyArray<Cell>): string {
  const counts = new Map<string, number>();
  for (const { style } of cells) {
    if (style.background !== undefined) {
      counts.set(style.background, (counts.get(style.background) ?? 0) + 1);
    }
  }
  const [most] = [...counts].toSorted(([, a], [, b]) => b - a);
  return most?.[0] ?? DEFAULT_BACKGROUND;
}

function drawShape(shape: Shape, x: number, y: number, attributes: string): string {
  const width = shape.width * CELL_WIDTH + (shape.width === 1 ? OVERLAP : 0);
  const height = shape.height * CELL_HEIGHT + (shape.height === 1 ? OVERLAP : 0);
  const left = x + shape.left * CELL_WIDTH;
  const top = y + shape.top * CELL_HEIGHT;
  return `<rect x="${left}" y="${top}" width="${width}" height="${height}" ${attributes}/>`;
}

function textAttributes({ bold, italic, strike, underline }: CellStyle): string {
  const lines = [strike && 'line-through', underline && 'underline'].filter(Boolean).join(' ');
  return [
    bold && ' font-weight="700"',
    italic && ' font-style="italic"',
    lines !== '' && ` text-decoration="${lines}"`,
  ]
    .filter(Boolean)
    .join('');
}

export function drawCapture(cells: ReadonlyArray<Cell>, { columns, rows }: TerminalSize): Page {
  const page = mostUsedBackground(cells);
  const backgrounds: Array<string> = [];
  const texts: Array<string> = [];
  for (const { x: column, y: row, text, style } of cells) {
    const x = column * CELL_WIDTH;
    const y = row * CELL_HEIGHT;
    const color = style.color ?? DEFAULT_COLOR;
    const [front, back] = style.reverse
      ? [style.background ?? page, color]
      : [color, style.background];
    if (back !== undefined) {
      backgrounds.push(drawShape({ left: 0, top: 0, width: 1, height: 1 }, x, y, `fill="${back}"`));
    }
    const attributes = `fill="${front}"${style.dim ? ' opacity=".6"' : ''}`;
    const shape = SHAPES.get(text);
    if (shape !== undefined) {
      texts.push(drawShape(shape, x, y, attributes));
    } else if (text !== ' ') {
      texts.push(
        `<text x="${x}" y="${y + BASELINE}" ${attributes}${textAttributes(style)}>${HTML_CODES.get(text) ?? text}</text>`,
      );
    }
  }
  const width = columns * CELL_WIDTH;
  const height = rows * CELL_HEIGHT;
  return {
    html: `<!doctype html><meta charset="utf8"><style>
body{margin:0;background:${page}}
svg{display:block;padding:${MARGIN}px}
text{font-family:"${FONT}";font-size:${FONT_SIZE}px;white-space:pre}
</style><svg width="${width}" height="${height}">${backgrounds.join('')}${texts.join('')}</svg>`,
    width: Math.ceil(width + 2 * MARGIN),
    height: Math.ceil(height + 2 * MARGIN),
  };
}
