// PROTOTYPE variant D: the room that is left. A grid of 40 cells at the left, and the free tokens at the right.
import { For, Show } from 'solid-js';
import type { Usage } from './data.ts';
import { cells, color, level, type Part, percent, Row, short, total, type Variant } from './kit.tsx';

const free = (usage: Usage): Part => {
  if (!usage.limit) return { text: `${short(total(usage))} used`, tone: 'muted' };
  const left = usage.limit - total(usage);
  return left > 0 ? { text: `${short(left)} free`, tone: level(percent(usage) ?? 0) } : { text: `${short(-left)} over`, tone: 'error' };
};
export const D: Variant = {
  name: 'free room',
  body: (props) => {
    const value = () => percent(props.usage) ?? 0;
    const filled = () => (total(props.usage) > 0 ? Math.max(1, cells(value(), 40)) : 0);
    const lines = (): ReadonlyArray<ReadonlyArray<Part>> => [
      [{ ...free(props.usage), bold: true }],
      props.usage.limit ? [{ text: `${short(total(props.usage))} used`, tone: 'muted' }] : [{ text: 'no limit known', tone: 'muted' }],
      props.usage.limit ? [{ text: `${short(props.usage.limit)} limit`, tone: 'muted' }] : [],
      [{ text: props.usage.note ?? (props.usage.tokens ? '' : 'no reply yet'), tone: 'warning' }],
    ];
    return (
      <box flexDirection="row" width="100%" gap={props.usage.limit ? 3 : 0}>
        <Show when={props.usage.limit}>
          <box flexShrink={0}>
            <For each={[0, 1, 2, 3]}>
              {(row) => {
                const on = () => Math.min(10, Math.max(0, filled() - row * 10));
                return (
                  <box flexDirection="row">
                    <Show when={on() > 0}><text wrapMode="none" fg={color(props.theme, level(value()))}>{'■ '.repeat(on())}</text></Show>
                    <Show when={on() < 10}><text wrapMode="none" fg={color(props.theme, 'faint')}>{'□ '.repeat(10 - on())}</text></Show>
                  </box>
                );
              }}
            </For>
          </box>
        </Show>
        <box flexGrow={1}><For each={lines()}>{(line) => <Row theme={props.theme} left={line} />}</For></box>
      </box>
    );
  },
  expanded: (usage) => (usage.limit ? [{ text: `${percent(usage)}%`, tone: 'muted' }] : []),
  folded: (usage) => [free(usage)],
};
