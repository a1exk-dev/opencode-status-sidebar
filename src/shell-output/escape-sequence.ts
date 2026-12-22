// The ANSI escape sequences: a sequence with a text, for example a link, then a sequence with numbers, for example a color,
// then the short sequences.
const SEQUENCES = new RegExp(
  [
    String.raw`\u001B\][^\u0007\u001B\u009C]*(?:\u0007|\u001B\\|\u009C)`,
    String.raw`(?:\u001B\[|\u009B)[0-?]*[ -/]*[@-~]`,
    String.raw`\u001B[ -/]*[0-~]`,
  ].join('|'),
  'g',
);

// The maximum length of a sequence that the Plugin finds. A link can have a long URL.
export const SEQUENCE_LENGTH = 4096;

// Gives the end of the escape sequence that `index` cuts, or `index` when it cuts none.
export function afterCutSequence(text: string, index: number): number {
  const from = Math.max(0, index - SEQUENCE_LENGTH);
  const near = text.slice(from, index + SEQUENCE_LENGTH);
  for (const match of near.matchAll(SEQUENCES)) {
    const start = from + match.index;
    const end = start + match[0].length;
    if (start >= index) {
      return index;
    }
    if (end > index) {
      return end;
    }
  }
  return index;
}
