// PROTOTYPE, second round: variant D with aligned columns and 4 other charts.
import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import { BODY, type Input, label, type Part, rate, Row, seconds, tg, type Tone, type Variant } from './kit.tsx';

type Id = 'ttft' | 'pp' | 'tg';
const LEVELS = '▁▂▃▄▅▆▇█';
type Themed = Input & { readonly theme: any };

// The lowest value has 1/8 of the height and the highest value has the full height, so that a small change shows.
// Gives the rows from the top to the bottom.
function chart(values: ReadonlyArray<number>, height: number): ReadonlyArray<string> {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const steps = height * 8;
  const sizes = values.map((value) => (high === low ? steps / 2 : 1 + Math.round(((value - low) / (high - low)) * (steps - 1))));
  return Array.from({ length: height }, (_, row) =>
    sizes.map((size) => {
      const own = Math.min(8, size - (height - 1 - row) * 8);
      return own <= 0 ? ' ' : LEVELS[own - 1]!;
    }).join(''),
  );
}
const turns = (view: Input['view'], id: Id, width: number): ReadonlyArray<number> =>
  [...view.history.map((item) => item[id]), view.stats[id]].filter((value) => value !== undefined).slice(-width);

// Draws a chart. The last bar has the accent color when it is this turn.
function Chart(props: { theme: any; values: ReadonlyArray<number>; height: number; own: boolean; right?: (row: number) => Part }): JSX.Element {
  return (
    <For each={chart(props.values, props.height)}>
      {(row, index) => (
        <Row theme={props.theme}
          left={props.own ? [{ text: row.slice(0, -1), tone: 'muted' }, { text: row.slice(-1), tone: 'accent' }] : [{ text: row, tone: 'muted' }]}
          right={props.right ? [props.right(index())] : []} />
      )}
    </For>
  );
}
// The first column starts at the left edge, the second is in the center, and the third ends at the right edge.
function Columns(props: Themed): JSX.Element {
  const line = (parts: readonly [Part, Part, Part], tone?: Tone): ReadonlyArray<Part> => {
    const [first, second, third] = parts;
    const start = Math.round((BODY - second.text.length) / 2);
    return [first, { ...second, text: ' '.repeat(start - first.text.length) + second.text },
      { ...third, text: third.text.padStart(BODY - start - second.text.length) }].map((part) => ({ ...part, tone: tone ?? part.tone, bold: !tone }));
  };
  const stats = () => props.view.stats;
  return (
    <>
      <Row theme={props.theme} left={line([{ text: seconds(stats().ttft), tone: 'base' }, { text: rate(stats().pp), tone: 'base' }, tg(props)])} />
      <Row theme={props.theme} left={line([{ text: label(props.look, 'ttft'), tone: 'muted' }, { text: label(props.look, 'pp'), tone: 'muted' }, { text: label(props.look, 'tg'), tone: 'muted' }], 'muted')} />
    </>
  );
}
const make = (name: string, Body: (props: Themed) => JSX.Element): Variant => ({
  name,
  body: (props) => <Body {...props} />,
  expanded: () => [],
  folded: (input) => [tg(input, 'muted')],
});

export const D1 = make('full-width chart', (props) => {
  const values = () => turns(props.view, 'tg', BODY);
  return (
    <>
      <Columns {...props} />
      <Show when={values().length > 1}>
        <text> </text>
        <Chart theme={props.theme} values={values()} height={1} own={props.view.stats.tg !== undefined} />
      </Show>
    </>
  );
});
export const D2 = make('tall chart with a scale', (props) => {
  const values = () => turns(props.view, 'tg', BODY - 5);
  const edge = (row: number): Part => ({
    text: row === 0 ? rate(Math.max(...values()), '') : row === 2 ? rate(Math.min(...values()), '') : '',
    tone: 'faint',
  });
  return (
    <>
      <Columns {...props} />
      <Show when={values().length > 1}>
        <text> </text>
        <Chart theme={props.theme} values={values()} height={3} own={props.view.stats.tg !== undefined} right={edge} />
      </Show>
    </>
  );
});
export const D3 = make('a chart for each value', (props) => {
  const row = (id: Id, value: () => Part): JSX.Element => {
    const line = () => {
      const values = turns(props.view, id, 18);
      return values.length > 1 ? chart(values, 1)[0]! : '';
    };
    const own = () => props.view.stats[id] !== undefined;
    return (
      <Row theme={props.theme}
        left={[{ text: label(props.look, id).padEnd(6), tone: 'muted' }, { text: own() ? line().slice(0, -1) : line(), tone: 'faint' }, { text: own() ? line().slice(-1) : '', tone: 'accent' }]}
        right={[value()]} />
    );
  };
  return (
    <>
      {row('ttft', () => ({ text: seconds(props.view.stats.ttft), tone: 'base' }))}
      {row('pp', () => ({ text: rate(props.view.stats.pp), tone: 'base' }))}
      {row('tg', () => tg(props))}
    </>
  );
});
export const D4 = make('TG during this turn', (props) => (
  <>
    <Columns {...props} />
    <Show when={props.view.curve.length > 1}>
      <text> </text>
      <Chart theme={props.theme} values={props.view.curve.slice(-BODY)} height={2} own={props.view.running} />
    </Show>
  </>
));
