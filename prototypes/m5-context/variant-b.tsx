// PROTOTYPE variant B and its textures T1 to T4: what fills the window. The title row holds the total and the percentage in the color of
// the level. The body has one bar with 3 colors, then a row for each part. The Operator selected T1.
import { Show } from 'solid-js';
import type { Usage } from './data.ts';
import { BODY, cells, level, type Part, percent, Row, short, total, type Tone, type Variant } from './kit.tsx';

const sum = (usage: Usage): ReadonlyArray<Part> => {
  if (usage.note === 'compacted') return [{ text: 'compacted', tone: 'muted' }];
  const about = usage.note === 'interrupted' ? '~' : '';
  const value = percent(usage);
  return [
    { text: `${about}${short(total(usage))}${usage.limit ? ` / ${short(usage.limit)}` : ''}`, tone: 'muted' },
    { text: value === undefined ? '' : `  ${about}${value}%`, tone: level(value ?? 0) },
  ];
};
// The glyphs of the bar: from the cache, new input, last reply, and empty.
const make = (name: string, glyphs: readonly [string, string, string, string]): Variant => ({
  name,
  body: (props) => {
    const tokens = () => props.usage.tokens ?? { cached: 0, input: 0, output: 0 };
    const scale = () => Math.max(props.usage.limit ?? 0, total(props.usage), 1);
    const size = (value: number): number => (value > 0 ? Math.max(1, cells((100 * value) / scale(), BODY)) : 0);
    const input = () => size(tokens().input);
    const output = () => size(tokens().output);
    const cached = () => Math.min(size(tokens().cached), BODY - input() - output());
    const line = (glyph: string, label: string, value: number, tone: Tone) => (
      <Row theme={props.theme} left={[{ text: `${glyph} `, tone }, { text: label, tone: 'muted' }]} right={[{ text: short(value), tone: 'base' }]} />
    );
    const mark = (index: 0 | 1 | 2): string => (glyphs[0] === '█' && glyphs[1] === '█' ? '■' : glyphs[index]);
    return (
      <>
        <Show when={props.usage.limit} fallback={<Row theme={props.theme} left={[{ text: 'no limit known', tone: 'muted' }]} />}>
          <Row theme={props.theme} left={[
            { text: glyphs[0].repeat(cached()), tone: 'accent' },
            { text: glyphs[1].repeat(input()), tone: 'warning' },
            { text: glyphs[2].repeat(output()), tone: 'success' },
            { text: glyphs[3].repeat(BODY - cached() - input() - output()), tone: 'faint' },
          ]} />
        </Show>
        <Show when={props.usage.tokens}>
          {line(mark(0), 'from the cache', tokens().cached, 'accent')}
          {line(mark(1), 'new input', tokens().input, 'warning')}
          {line(mark(2), 'last reply', tokens().output, 'success')}
        </Show>
      </>
    );
  },
  expanded: sum,
  folded: sum,
});
export const B = make('parts', ['█', '█', '█', '░']);
export const T1 = make('shades', ['█', '▓', '▒', '░']);
export const T2 = make('dense dots', ['▓', '▓', '▓', '░']);
export const T3 = make('squares', ['■', '■', '■', '□']);
export const T4 = make('braille', ['⣿', '⣿', '⣿', '⣀']);
