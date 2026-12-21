// PROTOTYPE variant A: the claude-tui look. 1 row for each value.
import { label, mark, rate, Row, seconds, tg, type Variant } from './kit.tsx';

export const A: Variant = {
  name: 'claude-tui rows',
  body: (props) => (
    <>
      <Row theme={props.theme} left={[{ text: label(props.look, 'ttft'), tone: 'muted' }]} right={[{ text: seconds(props.view.stats.ttft), tone: 'base' }]} />
      <Row theme={props.theme} left={[{ text: label(props.look, 'pp'), tone: 'muted' }]} right={[{ text: rate(props.view.stats.pp), tone: 'base' }]} />
      <Row theme={props.theme} left={[{ text: label(props.look, 'tg'), tone: 'muted' }]} right={[...mark(props), tg(props)]} />
    </>
  ),
  expanded: () => [],
  folded: (input) => [...mark(input), tg(input, 'muted')],
};
