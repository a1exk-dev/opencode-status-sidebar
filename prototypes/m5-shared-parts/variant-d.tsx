// PROTOTYPE variant D: the rows that need attention first. Each other state is one line that opens on a click.
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import { AGENTS, count, type Item, MCP, type State, TODO } from './data.ts';
import { click, createFrame, type Kit, Section, tone, type Tone } from './kit.tsx';

const PIE = ['○', '◔', '◑', '◕', '●', '◕', '◑', '◔'];
const MARKS: Record<State, { glyph: string; tone: Tone; word: string }> = {
  progress: { glyph: '◑', tone: 'warning', word: 'in progress' },
  failed: { glyph: '●', tone: 'error', word: 'failed' },
  waiting: { glyph: '○', tone: 'muted', word: 'waiting' },
  done: { glyph: '●', tone: 'success', word: 'done' },
  off: { glyph: '◌', tone: 'faint', word: 'off' },
};

export function VariantD(props: { readonly kit: Kit }): JSX.Element {
  const kit = props.kit;
  const frame = createFrame(kit, 6, 8, 2);
  const mark = (state: State): string => (state === 'progress' ? (PIE[frame()] ?? '') : MARKS[state].glyph);
  // A long name goes to a second line. The row cuts no text of an active item.
  const Active = (row: { item: Item }): JSX.Element => (
    <box flexDirection="row" width="100%">
      <text flexShrink={0} fg={tone(kit, MARKS[row.item.state].tone)}>{`${mark(row.item.state)} `}</text>
      <text flexGrow={1} flexShrink={1} wrapMode="word" fg={tone(kit, 'base')}>
        {row.item.name}
        <span style={{ fg: tone(kit, 'muted') }}>{row.item.detail ? ` ${row.item.detail}` : ''}</span>
      </text>
    </box>
  );
  const Group = (group: { items: ReadonlyArray<Item>; state: State }): JSX.Element => {
    const [open, setOpen] = createSignal(false);
    const rows = (): ReadonlyArray<Item> => group.items.filter((item) => item.state === group.state);
    return (
      <Show when={rows().length > 0}>
        <box flexDirection="row" width="100%" onMouseDown={click(() => setOpen(!open()))}>
          <text flexGrow={1} fg={tone(kit, 'muted')}>
            <span style={{ fg: tone(kit, MARKS[group.state].tone) }}>{MARKS[group.state].glyph}</span>
            {` ${rows().length} ${MARKS[group.state].word}`}
          </text>
          <text fg={tone(kit, 'faint')}>{open() ? '−' : '+'}</text>
        </box>
        <Show when={open()}>
          <For each={rows()}>
            {(item) => <text wrapMode="none" truncate fg={tone(kit, 'muted')}>{`  ${item.name}`}</text>}
          </For>
        </Show>
      </Show>
    );
  };
  const Groups = (list: { items: ReadonlyArray<Item> }): JSX.Element => (
    <>
      <For each={list.items.filter((item) => item.state === 'progress' || item.state === 'failed')}>
        {(item) => <Active item={item} />}
      </For>
      <Group items={list.items} state="waiting" />
      <Group items={list.items} state="done" />
      <Group items={list.items} state="off" />
    </>
  );
  const dots = (items: ReadonlyArray<Item>, folded: boolean): JSX.Element => (
    <For each={(['progress', 'failed'] as const).filter((state) => count(items, state) > 0)}>
      {(state) => <text fg={tone(kit, MARKS[state].tone)}>{` ${folded ? mark(state) : MARKS[state].glyph} ${count(items, state)}`}</text>}
    </For>
  );
  const level = (): Tone => (kit.percent() < 50 ? 'success' : kit.percent() < 80 ? 'warning' : 'error');
  // The text is inside the bar.
  const label = (): string => ` ${kit.percent()}%  ${kit.percent() * 2}k / 200k`.padEnd(35);
  const cut = (): number => Math.round((35 * kit.percent()) / 100);
  return (
    <>
      <Section kit={kit} id="context" title="Context"
        right={(folded) => (folded ? <text fg={tone(kit, level())}>{`${kit.percent()}%`}</text> : <text> </text>)}>
        <box flexDirection="row" onMouseDown={click(kit.nextPercent)}>
          <text bg={tone(kit, level())} fg={kit.theme.background.base}>{label().slice(0, cut())}</text>
          <text bg={kit.theme.border.base} fg={tone(kit, 'base')}>{label().slice(cut())}</text>
        </box>
      </Section>
      <Section kit={kit} id="todo" title="Todo" right={(folded) => dots(TODO, folded)}><Groups items={TODO} /></Section>
      <Section kit={kit} id="mcp" title="MCP" right={(folded) => dots(MCP, folded)}><Groups items={MCP} /></Section>
      <Section kit={kit} id="agents" title="Agents & shells" right={(folded) => dots(AGENTS, folded)}><Groups items={AGENTS} /></Section>
    </>
  );
}
