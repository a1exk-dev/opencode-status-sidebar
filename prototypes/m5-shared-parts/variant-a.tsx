// PROTOTYPE variant A: the claude-tui look. It needs a Nerd Font.
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { AGENTS, count, type Item, MCP, type State, TODO } from './data.ts';
import { click, createFrame, cutEnd, type Kit, Section, tone, type Tone } from './kit.tsx';

const MARKS: Record<State, { glyph: string; tone: Tone }> = {
  done: { glyph: '\u{f0133}', tone: 'success' },
  waiting: { glyph: '\u{f0130}', tone: 'faint' },
  progress: { glyph: '\u{f0aa3}', tone: 'warning' },
  failed: { glyph: '\u{f0159}', tone: 'error' },
  off: { glyph: '\u{f0377}', tone: 'faint' },
};
const ORDER: ReadonlyArray<State> = ['progress', 'done', 'failed', 'waiting', 'off'];

export function VariantA(props: { readonly kit: Kit }): JSX.Element {
  const kit = props.kit;
  const frame = createFrame(kit, 10, 8, 5);
  const Row = (row: { item: Item }): JSX.Element => (
    <box flexDirection="row" width="100%">
      <text flexShrink={0} fg={tone(kit, MARKS[row.item.state].tone)}>
        {`${row.item.state === 'progress' ? String.fromCodePoint(0xf0a9e + frame()) : MARKS[row.item.state].glyph}  `}
      </text>
      <text flexGrow={1} flexShrink={1} wrapMode="none" truncate
        fg={tone(kit, row.item.state === 'progress' || row.item.detail ? 'base' : 'muted')}>
        {cutEnd(row.item.name, 32 - (row.item.detail ? row.item.detail.length + 1 : 0))}
      </text>
      <Show when={row.item.detail}>
        <text flexShrink={0} wrapMode="none" fg={tone(kit, 'muted')}>{` ${row.item.detail}`}</text>
      </Show>
    </box>
  );
  const List = (list: { items: ReadonlyArray<Item>; cap: number }): JSX.Element => {
    const [all, setAll] = createSignal(false);
    return (
      <>
        <For each={all() ? list.items : list.items.slice(0, list.cap)}>{(item) => <Row item={item} />}</For>
        <Show when={list.items.length > list.cap}>
          <box flexDirection="row" justifyContent="flex-end" onMouseDown={click(() => setAll(!all()))}>
            <text fg={tone(kit, 'muted')}>{all() ? '↑ less' : '↓ more'}</text>
          </box>
        </Show>
      </>
    );
  };
  const tally = (items: ReadonlyArray<Item>): JSX.Element => (
    <For each={ORDER.filter((state) => count(items, state) > 0)}>
      {(state) => <text fg={tone(kit, MARKS[state].tone)}>{`  ${state === 'progress' ? String.fromCodePoint(0xf0a9e + frame()) : MARKS[state].glyph}  ${count(items, state)}`}</text>}
    </For>
  );
  const plain = (text: string): JSX.Element => <text fg={tone(kit, 'muted')}>{text}</text>;
  const filled = (): number => Math.round((30 * kit.percent()) / 100);
  const level = (): Tone => (kit.percent() < 50 ? 'success' : kit.percent() < 85 ? 'warning' : 'error');
  return (
    <>
      <Section kit={kit} id="context" title="Context" right={(folded) => plain(folded ? `${kit.percent()}%` : '')}>
        <box flexDirection="row" onMouseDown={click(kit.nextPercent)}>
          <text fg={tone(kit, level())}>{'━'.repeat(filled())}</text>
          <text fg={tone(kit, 'faint')}>{'─'.repeat(30 - filled())}</text>
          <text fg={tone(kit, 'base')}>{` ${kit.percent()}%`.padStart(5)}</text>
        </box>
        <text fg={tone(kit, 'muted')}>{`${kit.percent() * 2}k / 200k tokens`}</text>
      </Section>
      <Section kit={kit} id="todo" title="Todo" right={(folded) => (folded ? tally(TODO) : plain('3/12'))}>
        <List items={TODO} cap={8} />
      </Section>
      <Section kit={kit} id="mcp" title="MCP" right={(folded) => (folded ? tally(MCP) : plain('2/5'))}>
        <List items={MCP} cap={4} />
      </Section>
      <Section kit={kit} id="agents" title="Agents & shells" right={(folded) => (folded ? tally(AGENTS) : plain('2 running'))}>
        <List items={AGENTS} cap={4} />
      </Section>
    </>
  );
}
