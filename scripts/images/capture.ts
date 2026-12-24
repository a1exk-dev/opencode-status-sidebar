// Reads a capture of the terminal: the output of `tmux capture-pane -e`.

export interface CellStyle {
  readonly color?: string;
  readonly background?: string;
  readonly bold?: true;
  readonly dim?: true;
  readonly italic?: true;
  readonly underline?: true;
  readonly strike?: true;
  readonly reverse?: true;
}

export interface Cell {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly style: CellStyle;
}

// Each code of an SGR sequence (Select Graphic Rendition) changes one part of the style. `undefined` ends a part.
const STYLE_CHANGES: ReadonlyMap<number, CellStyle | { [Key in keyof CellStyle]: undefined }> =
  new Map([
    [1, { bold: true }],
    [2, { dim: true }],
    [3, { italic: true }],
    [4, { underline: true }],
    [7, { reverse: true }],
    [9, { strike: true }],
    [22, { bold: undefined, dim: undefined }],
    [23, { italic: undefined }],
    [24, { underline: undefined }],
    [27, { reverse: undefined }],
    [29, { strike: undefined }],
    [39, { color: undefined }],
    [49, { background: undefined }],
  ]);

const WIDE = /\p{Emoji_Presentation}|[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uFF00-\uFF60]/u;
// An SGR sequence, a different escape sequence, or one character.
// oxlint-disable-next-line eslint/no-control-regex -- Each escape sequence starts with the control character ESC.
const TOKEN = /\u001B\[([0-9;:]*)m|\u001B[^m]*?[\\@-~]|([\s\S])/gu;

// A variation selector takes no cell in the terminal.
export const withoutVariationSelectors = (text: string): string =>
  text.replaceAll(/[\uFE0E\uFE0F]/g, '');

const isNamedColor = (code: number): boolean =>
  (code >= 30 && code <= 37) ||
  (code >= 40 && code <= 47) ||
  (code >= 90 && code <= 97) ||
  (code >= 100 && code <= 107);

// The terminal decides how a color from its palette looks, so an image cannot show such a color.
function paletteError(codes: string): Error {
  return new Error(`The capture has the color ${codes}, but only RGB colors have a known look.`);
}

function applyCodes(style: CellStyle, codes: string): CellStyle {
  const parts = codes.split(';').map((part) => Number(part.split(':', 1)[0]));
  let next = style;
  for (let index = 0; index < parts.length; index += 1) {
    const code = parts[index] ?? 0;
    if (code === 0) {
      next = {};
    } else if (code === 38 || code === 48) {
      const [kind, red, green, blue] = parts.slice(index + 1, index + 5);
      if (kind !== 2) {
        throw paletteError(codes);
      }
      const color = `rgb(${red},${green},${blue})`;
      next = { ...next, ...(code === 38 ? { color } : { background: color }) };
      index += 4;
    } else if (isNamedColor(code)) {
      throw paletteError(codes);
    } else {
      next = { ...next, ...STYLE_CHANGES.get(code) };
    }
  }
  return next;
}

export function parseCapture(capture: string): ReadonlyArray<Cell> {
  const lines = withoutVariationSelectors(capture).replace(/\n$/, '').split('\n');
  const cells: Array<Cell> = [];
  let style: CellStyle = {};
  for (const [y, line] of lines.entries()) {
    let x = 0;
    for (const [, codes, text] of line.matchAll(TOKEN)) {
      if (codes !== undefined) {
        style = applyCodes(style, codes);
      } else if (text !== undefined) {
        cells.push({ x, y, text, style });
        x += WIDE.test(text) ? 2 : 1;
      }
    }
  }
  return cells;
}
