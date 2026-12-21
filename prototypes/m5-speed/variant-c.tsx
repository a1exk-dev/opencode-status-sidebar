// PROTOTYPE variant C: 1 row for all values. The folded title row holds the 3 values with no names.
import { label, mark, NONE, type Part, rate, Row, seconds, tg, type Variant } from './kit.tsx';

export const C: Variant = {
  name: '1 row',
  body: (props) => {
    const name = (id: 'ttft' | 'pp' | 'tg'): Part => ({
      text: `${props.look.words ? { ttft: 'first', pp: 'prompt', tg: 'reply' }[id] : label(props.look, id)} `,
      tone: 'muted',
    });
    const gap: Part = { text: ' · ', tone: 'faint' };
    return (
      <Row theme={props.theme} left={[
        name('ttft'), { text: seconds(props.view.stats.ttft), tone: 'base' }, gap,
        name('pp'), { text: rate(props.view.stats.pp, ''), tone: 'base' }, gap,
        name('tg'), tg(props, 'base', ''),
      ]} />
    );
  },
  expanded: (input) => [...mark(input), { text: 't/s', tone: 'muted' }],
  folded: (input) => {
    const { ttft, pp } = input.view.stats;
    if (ttft === undefined) return [...mark(input), { text: NONE, tone: 'muted' }];
    return [...mark(input), { text: `${seconds(ttft)} · ${rate(pp, '')} · `, tone: 'muted' }, tg(input, 'muted')];
  },
};
