import { shortNumber } from '../short-number.ts';

// The TG of each turn that has one, from the oldest turn to the newest turn.
export type Bars = {
  readonly speeds: ReadonlyArray<number>;
  // True when the last of `speeds` is the TG of the last turn of the session.
  readonly hasLastTurn: boolean;
};

// One row of the chart. A part with no text is empty.
export type ChartRow = {
  readonly older: string;
  readonly last: string;
  readonly scale: string;
};

const LEVELS = '▁▂▃▄▅▆▇█';
export const CHART_ROWS = 3;
const TOP_LEVEL = CHART_ROWS * LEVELS.length;
const MAX_BARS = 30;
// The columns between the bars and the scale.
const SCALE_GAP = 1;

type Scale = {
  readonly lowest: number;
  readonly highest: number;
};

const scaleOf = (speeds: ReadonlyArray<number>): Scale => ({
  lowest: Math.min(...speeds),
  highest: Math.max(...speeds),
});

const scaleText = (speed: number): string => shortNumber(Math.round(speed));

// The newest speeds that fit in `width` columns next to their own scale.
function newestThatFit(speeds: ReadonlyArray<number>, width: number): ReadonlyArray<number> {
  for (let count = Math.min(MAX_BARS, speeds.length); count > 0; count -= 1) {
    const newest = speeds.slice(-count);
    const { lowest, highest } = scaleOf(newest);
    const scaleWidth = Math.max(scaleText(lowest).length, scaleText(highest).length);
    if (count + SCALE_GAP + scaleWidth <= width) {
      return newest;
    }
  }
  return [];
}

// The lowest speed has level 1, so that a small change shows.
const levelOf = (speed: number, { lowest, highest }: Scale): number =>
  highest === lowest
    ? TOP_LEVEL / 2
    : 1 + Math.round(((speed - lowest) / (highest - lowest)) * (TOP_LEVEL - 1));

// The part of a bar that is in one row. `below` is the number of levels in the rows below it.
const glyphAt = (level: number, below: number): string =>
  level <= below ? ' ' : (LEVELS[Math.min(level - below, LEVELS.length) - 1] ?? '');

// The rows from the top to the bottom in a body of `width` columns. There are no rows when no bar fits.
export function chartRows({ speeds, hasLastTurn }: Bars, width: number): ReadonlyArray<ChartRow> {
  const shown = newestThatFit(speeds, width);
  if (shown.length === 0) {
    return [];
  }
  const scale = scaleOf(shown);
  const levels = shown.map((speed) => levelOf(speed, scale));
  const olderCount = hasLastTurn ? levels.length - 1 : levels.length;
  return Array.from({ length: CHART_ROWS }, (_, row) => {
    const below = (CHART_ROWS - 1 - row) * LEVELS.length;
    const glyphs = levels.map((level) => glyphAt(level, below));
    return {
      older: glyphs.slice(0, olderCount).join(''),
      last: glyphs.slice(olderCount).join(''),
      scale: rowScale(row, scale),
    };
  });
}

function rowScale(row: number, { lowest, highest }: Scale): string {
  if (row === 0) {
    return scaleText(highest);
  }
  return row === CHART_ROWS - 1 ? scaleText(lowest) : '';
}
