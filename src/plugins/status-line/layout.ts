import type { Stats } from './stats.ts';

export type StatId = 'ttft' | 'pp' | 'tg';
export type Stat = { readonly id: StatId; readonly label: string; readonly value: string };

export const STAT_SEPARATOR = ' · ';

// The stats that a narrow row drops, in this sequence. TG always stays.
const DROP_ORDER: ReadonlyArray<StatId> = ['pp', 'ttft'];

const NO_VALUE = '-';

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatRate(rate: number): string {
  return Math.round(rate) < 1000 ? String(Math.round(rate)) : `${(rate / 1000).toFixed(1)}k`;
}

// Gives the speed stats in the sequence of the Status line.
export function formatStats(stats: Stats): Array<Stat> {
  const rate = (value: number | undefined, prefix = ''): string =>
    value === undefined ? NO_VALUE : `${prefix}${formatRate(value)} t/s`;
  return [
    {
      id: 'ttft',
      label: 'TTFT',
      value: stats.ttft === undefined ? NO_VALUE : formatSeconds(stats.ttft),
    },
    { id: 'pp', label: 'PP', value: rate(stats.pp) },
    { id: 'tg', label: 'TG', value: rate(stats.tg, stats.estimate ? '~' : '') },
  ];
}

// The theme color of a text part of the speed stats.
export type Tone = 'base' | 'muted';
export type Segment = { readonly text: string; readonly tone: Tone };

// The first stat has no separator before it. The gap of the opencode row separates the stats from the opencode items.
export function toSegments(stats: ReadonlyArray<Stat>): Array<Segment> {
  return stats.flatMap((stat, index): Array<Segment> => [
    ...(index > 0 ? [{ text: STAT_SEPARATOR, tone: 'muted' as const }] : []),
    { text: `${stat.label} `, tone: 'muted' },
    { text: stat.value, tone: 'base' },
  ]);
}

// Each character of the speed stats is 1 code unit and 1 column wide: ASCII and `·`.
export function statsWidth(stats: ReadonlyArray<Stat>): number {
  return toSegments(stats).reduce((sum, segment) => sum + segment.text.length, 0);
}

export function fitStats(stats: ReadonlyArray<Stat>, width: number): Array<Stat> {
  const dropped = new Set<StatId>();
  const fitted = (): Array<Stat> => stats.filter((stat) => !dropped.has(stat.id));
  for (const id of DROP_ORDER) {
    if (statsWidth(fitted()) <= width) {
      break;
    }
    dropped.add(id);
  }
  return fitted();
}

// The width of the stats that `DROP_ORDER` never drops.
export function minStatsWidth(stats: ReadonlyArray<Stat>): number {
  return statsWidth(fitStats(stats, 0));
}
