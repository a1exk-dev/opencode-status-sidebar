import type { Stats } from './stats.ts';

export type StatId = 'ttft' | 'pp' | 'tg';
export type Stat = { readonly id: StatId; readonly label: string; readonly value: string };

export type HintId = 'interrupt' | 'commands';
// `armed` is true after the first press of the interrupt key: the next press stops the reply.
export type Hint = {
  readonly id: HintId;
  readonly key: string;
  readonly action: string;
  readonly armed: boolean;
};

// The stats go on the left. The spinner and the key hints go on the right.
export type Line = {
  readonly stats: ReadonlyArray<Stat>;
  readonly spinner: boolean;
  readonly hints: ReadonlyArray<Hint>;
};

// The formatted shortcut of each command. An empty text means that the command has no key.
export type Keys = { readonly interrupt: string; readonly commands: string };

export const STAT_SEPARATOR = ' · ';

// The items that a narrow line drops, in this sequence. The other items stay.
export const DROP_ORDER: ReadonlyArray<StatId | HintId> = ['commands', 'pp', 'ttft'];

const NO_VALUE = '-';

// opencode formats the escape key as `escape`, but its own footer shows `esc`.
export function formatKey(shortcut: string): string {
  return shortcut.replaceAll(/\bescape\b/g, 'esc');
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatRate(rate: number): string {
  return Math.round(rate) < 1000 ? String(Math.round(rate)) : `${(rate / 1000).toFixed(1)}k`;
}

export function buildLine(stats: Stats, running: boolean, keys: Keys, armed: boolean): Line {
  const rate = (value: number | undefined, prefix = ''): string =>
    value === undefined ? NO_VALUE : `${prefix}${formatRate(value)} t/s`;
  const hint: Hint = running
    ? {
        id: 'interrupt',
        key: keys.interrupt,
        action: armed ? 'again to interrupt' : 'interrupt',
        armed,
      }
    : { id: 'commands', key: keys.commands, action: 'commands', armed: false };
  return {
    stats: [
      {
        id: 'ttft',
        label: 'TTFT',
        value: stats.ttft === undefined ? NO_VALUE : formatSeconds(stats.ttft),
      },
      { id: 'pp', label: 'PP', value: rate(stats.pp) },
      { id: 'tg', label: 'TG', value: rate(stats.tg, stats.estimate ? '~' : '') },
    ],
    spinner: running,
    hints: hint.key === '' ? [] : [hint],
  };
}

// A copy of SPINNER_FRAMES of opencode, because the host does not give it to a Plugin.
export const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

// The theme color of a text part of the Status line.
export type Tone = 'base' | 'muted' | 'accent' | 'warning';
export type Segment = { readonly text: string; readonly tone: Tone };

export function leftSegments(line: Line): Array<Segment> {
  return line.stats.flatMap((stat, index): Array<Segment> => [
    ...(index > 0 ? [{ text: STAT_SEPARATOR, tone: 'muted' as const }] : []),
    { text: `${stat.label} `, tone: 'muted' },
    { text: stat.value, tone: 'base' },
  ]);
}

// `spinner` is the spinner frame to draw.
export function rightSegments(line: Line, spinner: string): Array<Segment> {
  const parts: Array<Array<Segment>> = [
    ...(line.spinner ? [[{ text: spinner, tone: 'accent' as const }]] : []),
    // As the host footer does, an armed hint draws the key and the action in the warning color.
    ...line.hints.map((hint): Array<Segment> => [
      { text: hint.key, tone: hint.armed ? 'warning' : 'base' },
      { text: ` ${hint.action}`, tone: hint.armed ? 'warning' : 'muted' },
    ]),
  ];
  return parts.flatMap((part, index) =>
    index > 0 ? [{ text: ' ', tone: 'muted' as const }, ...part] : part,
  );
}

// Each character of the Status line is 1 code unit and 1 column wide: ASCII, `·`, and the spinner frames.
const segmentsWidth = (segments: ReadonlyArray<Segment>): number =>
  segments.reduce((sum, segment) => sum + segment.text.length, 0);

// The left side, at least 1 space, and the right side. Each spinner frame has the same width.
export function lineWidth(line: Line): number {
  const left = segmentsWidth(leftSegments(line));
  const right = segmentsWidth(rightSegments(line, SPINNER_FRAMES[0] ?? ''));
  return left + (left > 0 && right > 0 ? 1 : 0) + right;
}

export function fitLine(line: Line, width: number): Line {
  const dropped = new Set<StatId | HintId>();
  const fitted = (): Line => ({
    ...line,
    stats: line.stats.filter((stat) => !dropped.has(stat.id)),
    hints: line.hints.filter((hint) => !dropped.has(hint.id)),
  });
  for (const id of DROP_ORDER) {
    if (lineWidth(fitted()) <= width) {
      break;
    }
    dropped.add(id);
  }
  return fitted();
}
