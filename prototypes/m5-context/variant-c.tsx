// PROTOTYPE variant C: 1 row and no bar. The color is on the percent, and a word replaces a missing value.
import type { Usage } from './data.ts';
import { full, level, type Part, percent, Row, short, total, type Variant } from './kit.tsx';

const share = (usage: Usage): Part => {
  const value = percent(usage);
  if (!usage.tokens) return { text: usage.note === 'compacted' ? 'compacted' : 'empty', tone: 'muted' };
  if (value === undefined) return { text: 'no limit known', tone: 'muted' };
  // `~`: the value is from the reply before the interrupted reply.
  return { text: `${usage.note === 'interrupted' ? '~' : ''}${value}%`, tone: level(value), bold: true };
};
export const C: Variant = {
  name: '1 row',
  body: (props) => (
    <Row theme={props.theme}
      left={[
        { text: props.usage.tokens ? full(total(props.usage)) : '0', tone: 'base' },
        { text: props.usage.limit ? ` of ${short(props.usage.limit)} tokens` : ' tokens', tone: 'muted' },
      ]}
      right={[share(props.usage)]} />
  ),
  expanded: () => [],
  folded: (usage) =>
    usage.tokens && !usage.limit ? [{ text: short(total(usage)), tone: 'muted' }] : [share(usage)],
};
