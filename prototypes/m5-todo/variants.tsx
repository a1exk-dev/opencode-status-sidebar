// PROTOTYPE. 4 variants of the todo Sidebar plugin.
import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import type { Status, Todo } from './data.ts';
import { BODY, CAP, click, count, Item, type Look, mark, type Part, progress, Row, tally, TONES, type Variant, Wrapped } from './kit.tsx';

const isOpen = (item: Todo): boolean => item.status === 'in_progress' || item.status === 'pending';
// The item that the agent works on, or the next one.
const current = (items: ReadonlyArray<Todo>): number => {
  const active = items.findIndex((item) => item.status === 'in_progress');
  return active === -1 ? items.findIndex((item) => item.status === 'pending') : active;
};
// The rows of a list that is longer than the row limit, and the count of the items above them.
function rows(items: ReadonlyArray<Todo>, look: Look): { readonly shown: ReadonlyArray<Todo>; readonly above: number } {
  if (items.length <= CAP) return { shown: items, above: 0 };
  if (look.order === 'open items first') {
    const rank: ReadonlyArray<Status> = ['in_progress', 'pending', 'completed', 'cancelled'];
    return { shown: items.toSorted((a, b) => rank.indexOf(a.status) - rank.indexOf(b.status)).slice(0, CAP), above: 0 };
  }
  // The item in progress is in the third row, so that the 2 items before it show.
  const now = current(items) === -1 ? items.length : current(items);
  const above = look.order === 'list order' ? 0 : Math.max(0, Math.min(now - 2, items.length - CAP));
  return { shown: items.slice(above, above + CAP), above };
}
const Items = (props: { theme: any; items: ReadonlyArray<Todo>; look: Look }): JSX.Element => (
  <For each={props.items}>{(item) => <Item theme={props.theme} item={item} look={props.look} />}</For>
);
const Toggle = (props: { theme: any; left?: string; text: string; run: () => void }): JSX.Element => (
  <box width="100%" onMouseDown={click(props.run)}>
    <Row theme={props.theme} left={[{ text: props.left ?? '', tone: 'faint' }]} right={[{ text: props.text, tone: 'muted' }]} />
  </box>
);

export const A: Variant = {
  name: 'claude-tui',
  expanded: ({ items }) => [{ text: progress(items), tone: 'muted' }],
  folded: tally,
  body: (props) => {
    const part = () => rows(props.items, props.look);
    const hidden = () => {
      const below = props.items.length - part().above - CAP;
      if (props.look.order !== 'follows the work') return '';
      return [part().above > 0 ? `${part().above} above` : '', below > 0 ? `${below} below` : ''].filter(Boolean).join(', ');
    };
    return (
      <>
        <Items theme={props.theme} look={props.look} items={props.open ? props.items : part().shown} />
        <Show when={props.items.length > CAP}>
          <Toggle theme={props.theme} left={props.open ? '' : hidden()} text={props.open ? '↑ less' : '↓ more'} run={props.toggle} />
        </Show>
      </>
    );
  },
};

export const B: Variant = {
  name: 'now and next',
  expanded: ({ items }) => [{ text: progress(items), tone: 'muted' }],
  // The title row takes 8 columns, and the mark and the count take the other columns.
  folded: ({ items, look }) => {
    const item = items[current(items)];
    return item
      ? [mark(item.status, look), { text: item.content.length > 17 ? `${item.content.slice(0, 16)}…` : item.content, tone: 'muted' }, { text: `  ${progress(items)}`, tone: 'muted' }]
      : [mark('completed', look), { text: progress(items), tone: 'muted' }];
  },
  body: (props) => {
    const active = () => props.items.filter((item) => item.status === 'in_progress');
    const next = () => props.items.filter((item) => item.status === 'pending').slice(0, 3);
    const total = () => props.items.length - count(props.items, 'cancelled');
    const filled = () => (total() ? Math.round((BODY * count(props.items, 'completed')) / total()) : 0);
    const rest = () => {
      const waiting = count(props.items, 'pending') - next().length;
      const done = count(props.items, 'completed');
      return [waiting > 0 ? `${waiting} waiting` : '', done > 0 ? `${done} done` : ''].filter(Boolean).join(', ');
    };
    return (
      <>
        <Row theme={props.theme} left={[{ text: '━'.repeat(filled()), tone: 'success' }, { text: '─'.repeat(BODY - filled()), tone: 'faint' }]} />
        <text> </text>
        <Show when={!props.open} fallback={<Items theme={props.theme} look={props.look} items={props.items} />}>
          <For each={active()}>{(item) => <Wrapped theme={props.theme} item={item} look={props.look} />}</For>
          <Items theme={props.theme} look={props.look} items={next()} />
        </Show>
        <Toggle theme={props.theme} left={props.open ? '' : rest()} text={props.open ? '↑ less' : '↓ all'} run={props.toggle} />
      </>
    );
  },
};

export const C: Variant = {
  name: 'finished items in 1 row',
  expanded: ({ items }) => [{ text: progress(items), tone: 'muted' }],
  folded: ({ items, look }) => [
    ...(count(items, 'in_progress') ? [mark('in_progress', look)] : items.some(isOpen) ? [] : [mark('completed', look)]),
    { text: progress(items), tone: 'muted' },
  ],
  body: (props) => {
    const closed = () => props.items.filter((item) => !isOpen(item));
    const open = () => props.items.filter(isOpen);
    const line = () => [`${count(props.items, 'completed')} done`, count(props.items, 'cancelled') ? `${count(props.items, 'cancelled')} cancelled` : ''].filter(Boolean).join(', ');
    return (
      <>
        <Show when={closed().length > 0}>
          <box width="100%" onMouseDown={click(props.toggle)}>
            <Row theme={props.theme} left={[mark('completed', props.look), { text: line(), tone: 'muted' }]} right={[{ text: props.open ? '−' : '+', tone: 'muted' }]} />
          </box>
          <Show when={props.open}>
            <box paddingLeft={3} width="100%">
              <For each={closed()}>
                {(item) => <Row theme={props.theme} left={[{ text: item.content.length > 32 ? `${item.content.slice(0, 31)}…` : item.content, tone: 'faint', strike: item.status === 'cancelled' && props.look.cancelled === 'struck through' }]} />}
              </For>
            </box>
          </Show>
        </Show>
        <Items theme={props.theme} look={props.look} items={open().slice(0, CAP)} />
        <Show when={open().length > CAP}>
          <Row theme={props.theme} left={[{ text: `${open().length - CAP} more waiting`, tone: 'faint' }]} />
        </Show>
      </>
    );
  },
};

// 1 cell group for each item, in list order. More items than columns share a cell.
function strip(items: ReadonlyArray<Todo>, width: number, gap: boolean): ReadonlyArray<Part> {
  const size = gap ? Math.max(1, Math.min(4, Math.floor((width + 1) / items.length) - 1)) : 1;
  const step = Math.max(1, items.length / (gap ? Math.floor((width + 1) / 2) : width));
  const cells = Array.from({ length: Math.min(items.length, Math.ceil(items.length / step)) }, (_, index) => items[Math.floor(index * step)]!);
  return cells.map((item, index) => ({
    text: (item.status === 'pending' || item.status === 'cancelled' ? '─' : '━').repeat(size) + (gap && index < cells.length - 1 ? ' ' : ''),
    tone: TONES[item.status],
  }));
}
export const D: Variant = {
  name: 'strip and 1 item',
  expanded: ({ items }) => [{ text: progress(items), tone: 'muted' }],
  folded: ({ items }) => [...strip(items, 18, false), { text: `  ${progress(items)}`, tone: 'muted' }],
  body: (props) => {
    const now = () => {
      const active = props.items.filter((item) => item.status === 'in_progress');
      const next = props.items.filter((item) => item.status === 'pending').slice(0, 1);
      return active.length ? active : next;
    };
    return (
      <box width="100%" onMouseDown={click(props.toggle)}>
        <Row theme={props.theme} left={strip(props.items, BODY, true)} />
        <text> </text>
        <Show when={!props.open} fallback={<Items theme={props.theme} look={props.look} items={props.items} />}>
          <For each={now()} fallback={<Row theme={props.theme} left={[mark('completed', props.look), { text: 'all done', tone: 'muted' }]} />}>
            {(item) => <Wrapped theme={props.theme} item={item} look={props.look} />}
          </For>
        </Show>
      </box>
    );
  },
};
