// PROTOTYPE variant A: the claude-tui look. A bar, then the tokens and the limit.
// No reply and a compaction read 0. An interrupted reply keeps the value of the reply before it, with no sign.
import { Show } from 'solid-js';
import { BODY, cells, full, level, percent, Row, short, total, type Variant } from './kit.tsx';

export const A: Variant = {
  name: 'claude-tui',
  body: (props) => {
    const value = () => percent(props.usage);
    const right = () => ` ${value()}%`.padStart(5);
    const width = () => BODY - right().length;
    const filled = () => cells(value() ?? 0, width());
    return (
      <>
        <Show when={value() !== undefined}>
          <Row theme={props.theme}
            left={[{ text: '━'.repeat(filled()), tone: level(value() ?? 0) }, { text: '─'.repeat(width() - filled()), tone: 'faint' }]}
            right={[{ text: right(), tone: 'base' }]} />
        </Show>
        <Row theme={props.theme} left={[{ text: `${full(total(props.usage))}${props.usage.limit ? ` / ${short(props.usage.limit)}` : ''} tokens`, tone: 'muted' }]} />
      </>
    );
  },
  expanded: () => [],
  folded: (usage) => {
    const value = percent(usage);
    return [{ text: value === undefined ? short(total(usage)) : `${value}%`, tone: 'muted' }];
  },
};
