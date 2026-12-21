// PROTOTYPE, second round: variant D with a strip that always has the full width, and the folded title row of variant A.
import { For, Show } from 'solid-js';
import type { Status, Todo } from './data.ts';
import { BODY, click, Item, mark, type Part, progress, Row, tally, TONES, type Variant, Wrapped } from './kit.tsx';

// When items share a column, the first status in this list gives its color, so that the work in progress always shows.
const RANK: ReadonlyArray<Status> = ['in_progress', 'pending', 'completed', 'cancelled'];
const line = (status: Status): string => (status === 'completed' || status === 'in_progress' ? '━' : '─');

// 1 part for each item, in list order. The parts differ by a maximum of 1 column and always fill the width.
export function strip(items: ReadonlyArray<Todo>, width: number): ReadonlyArray<Part> {
  const total = items.length;
  if (total > width) {
    return Array.from({ length: width }, (_, index) => {
      const own = items.slice(Math.floor((index * total) / width), Math.floor(((index + 1) * total) / width));
      const status = RANK.find((each) => own.some((item) => item.status === each))!;
      return { text: line(status), tone: TONES[status] };
    });
  }
  // A gap of 1 column is between the parts while each part keeps 1 column or more.
  const gap = total * 2 - 1 <= width ? 1 : 0;
  const cells = width - gap * (total - 1);
  return items.map((item, index) => ({
    text: line(item.status).repeat(Math.floor(((index + 1) * cells) / total) - Math.floor((index * cells) / total)) + (index < total - 1 ? ' '.repeat(gap) : ''),
    tone: TONES[item.status],
  }));
}

export const D2: Variant = {
  name: 'full-width strip',
  expanded: ({ items }) => [{ text: progress(items), tone: 'muted' }],
  folded: tally,
  body: (props) => {
    const now = () => {
      const active = props.items.filter((item) => item.status === 'in_progress');
      return active.length ? active : props.items.filter((item) => item.status === 'pending').slice(0, 1);
    };
    return (
      <box width="100%" onMouseDown={click(props.toggle)}>
        <Row theme={props.theme} left={strip(props.items, BODY)} />
        <text> </text>
        <Show when={!props.open} fallback={<For each={props.items}>{(item) => <Item theme={props.theme} item={item} look={props.look} />}</For>}>
          <For each={now()} fallback={<Row theme={props.theme} left={[mark('completed', props.look), { text: 'all done', tone: 'muted' }]} />}>
            {(item) => <Wrapped theme={props.theme} item={item} look={props.look} />}
          </For>
        </Show>
        <Show when={props.look.hint}>
          <Row theme={props.theme} left={[]} right={[{ text: props.open ? '↑ less' : '↓ more', tone: 'muted' }]} />
        </Show>
      </box>
    );
  },
};
