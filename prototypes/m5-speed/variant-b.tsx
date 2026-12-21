// PROTOTYPE variant B: where the time went. The bar is the time of the turn, as the bar of the context Sidebar plugin.
import { BODY, label, mark, type Part, rate, Row, seconds, tg, type Variant } from './kit.tsx';

export const B: Variant = {
  name: 'time bar',
  body: (props) => {
    const bar = (): ReadonlyArray<Part> => {
      const { wait, write } = props.view;
      if (wait + write === 0) return [{ text: '░'.repeat(BODY), tone: 'faint' }];
      const waited = write === 0 ? BODY : Math.min(BODY - 1, Math.max(1, Math.round((BODY * wait) / (wait + write))));
      return [{ text: '▒'.repeat(waited), tone: 'warning' }, { text: '█'.repeat(BODY - waited), tone: 'accent' }];
    };
    const time = (ms: number): Part => ({ text: (ms > 0 ? seconds(ms) : '').padStart(7), tone: 'muted' });
    const speed = (part: Part): Part => ({ ...part, text: part.text.padStart(11) });
    return (
      <>
        <Row theme={props.theme} left={bar()} />
        <Row theme={props.theme}
          left={[{ text: '▒ ', tone: 'warning' }, { text: props.look.words ? 'wait' : 'TTFT, PP', tone: 'muted' }]}
          right={[time(props.view.wait), speed({ text: rate(props.view.stats.pp), tone: 'base' })]} />
        <Row theme={props.theme}
          left={[{ text: '█ ', tone: 'accent' }, { text: label(props.look, 'tg'), tone: 'muted' }]}
          right={[time(props.view.write), speed(tg(props))]} />
      </>
    );
  },
  expanded: (input) => [...mark(input), { text: input.view.wait > 0 ? seconds(input.view.wait + input.view.write) : '', tone: 'muted' }],
  folded: (input) => [...mark(input), { text: input.view.stats.ttft === undefined ? '' : `${seconds(input.view.stats.ttft)}  `, tone: 'muted' }, tg(input)],
};
