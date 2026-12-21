// PROTOTYPE variant D: 3 columns, and a chart of TG for the last turns. The last bar is this turn.
import { Show } from 'solid-js';
import { label, mark, type Part, rate, Row, seconds, tg, type Variant } from './kit.tsx';

const COLUMN = 13;
const pad = (part: Part): Part => ({ ...part, text: part.text.padEnd(COLUMN) });

export const D: Variant = {
  name: 'columns and chart',
  body: (props) => {
    const chart = (): readonly [string, string] => {
      const own = props.view.stats.tg;
      const values = [...props.view.history.map((item) => item.tg), ...(own === undefined ? [] : [own])];
      const top = Math.max(...values, 1);
      const bars = values.map((value) => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor((8 * value) / top))]!);
      return own === undefined ? [bars.join(''), ''] : [bars.slice(0, -1).join(''), bars.at(-1)!];
    };
    return (
      <>
        <Row theme={props.theme} left={[
          pad({ text: seconds(props.view.stats.ttft), tone: 'base', bold: true }),
          pad({ text: rate(props.view.stats.pp), tone: 'base', bold: true }),
          { ...tg(props), bold: true },
        ]} />
        <Row theme={props.theme} left={[
          pad({ text: label(props.look, 'ttft'), tone: 'muted' }),
          pad({ text: label(props.look, 'pp'), tone: 'muted' }),
          { text: label(props.look, 'tg'), tone: 'muted' },
        ]} />
        <Show when={props.view.history.length > 0}>
          <text> </text>
          <Row theme={props.theme} left={[{ text: chart()[0], tone: 'muted' }, { text: chart()[1], tone: 'accent' }]}
            right={[{ text: `last ${props.view.history.length + 1} turns`, tone: 'faint' }]} />
        </Show>
      </>
    );
  },
  expanded: mark,
  folded: (input) => [...mark(input), tg(input, 'muted')],
};
