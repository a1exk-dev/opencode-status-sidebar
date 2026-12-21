// PROTOTYPE variant C: no marks. A colored edge gives the state, and each row has 2 lines. Long lists scroll inside.
import { TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import { AGENTS, count, type Item, MCP, type State, TODO } from './data.ts';
import { click, createFrame, type Kit, Section, tone, type Tone } from './kit.tsx';

const EDGE: Record<State, Tone> = {
  done: 'success', waiting: 'faint', progress: 'accent', failed: 'error', off: 'faint',
};
const WORD: Record<State, string> = {
  done: 'done', waiting: 'waiting', progress: 'in progress', failed: 'failed', off: 'cancelled',
};

export function VariantC(props: { readonly kit: Kit }): JSX.Element {
  const kit = props.kit;
  // A light goes through the name of the row in progress.
  const frame = createFrame(kit, 12.5, 40, -10);
  const Name = (row: { item: Item }): JSX.Element => (
    <Show
      when={row.item.state === 'progress'}
      fallback={
        <text wrapMode="none" truncate fg={tone(kit, row.item.state === 'failed' ? 'base' : 'muted')}
          attributes={row.item.state === 'off' ? TextAttributes.STRIKETHROUGH : 0}>
          {row.item.name}
        </text>
      }
    >
      <text wrapMode="none" truncate fg={tone(kit, 'base')}>
        {row.item.name.slice(0, Math.max(0, frame() - 3))}
        <span style={{ fg: tone(kit, 'accent') }}>{row.item.name.slice(Math.max(0, frame() - 3), Math.max(0, frame() + 3))}</span>
        {row.item.name.slice(Math.max(0, frame() + 3))}
      </text>
    </Show>
  );
  const Row = (row: { item: Item }): JSX.Element => (
    <box flexDirection="row" width="100%">
      <text flexShrink={0} fg={tone(kit, EDGE[row.item.state])}>{row.item.detail ? '▎\n▎' : '▎'}</text>
      <box flexGrow={1} flexShrink={1} paddingLeft={1}>
        <Name item={row.item} />
        <Show when={row.item.detail}>
          <text wrapMode="none" truncate fg={tone(kit, 'faint')}>{row.item.detail}</text>
        </Show>
      </box>
    </box>
  );
  // A meter in the title row: one cell for each item, or 8 cells.
  const meter = (items: ReadonlyArray<Item>): JSX.Element => {
    const cells = [...items].sort((a, b) => Object.keys(EDGE).indexOf(a.state) - Object.keys(EDGE).indexOf(b.state));
    return <For each={cells}>{(item) => <text fg={tone(kit, EDGE[item.state])}>▪</text>}</For>;
  };
  const words = (items: ReadonlyArray<Item>): JSX.Element => (
    <For each={(['progress', 'failed'] as const).filter((state) => count(items, state) > 0)}>
      {(state) => <text fg={tone(kit, EDGE[state])}>{` ${count(items, state)} ${WORD[state]}`}</text>}
    </For>
  );
  const filled = (): number => Math.round((20 * kit.percent()) / 100);
  const level = (): Tone => (kit.percent() < 60 ? 'accent' : kit.percent() < 85 ? 'warning' : 'error');
  return (
    <>
      <Section kit={kit} id="context" title="Context" right={() => <text fg={tone(kit, level())}>{`${kit.percent()}%`}</text>}>
        <box flexDirection="row" onMouseDown={click(kit.nextPercent)}>
          <text fg={tone(kit, level())}>{'▰'.repeat(filled())}</text>
          <text fg={tone(kit, 'faint')}>{'▱'.repeat(20 - filled())}</text>
          <text fg={tone(kit, 'muted')}>{`  ${kit.percent() * 2}k / 200k`}</text>
        </box>
      </Section>
      <Section kit={kit} id="todo" title="Todo" right={() => meter(TODO)}>
        <scrollbox height={6}><For each={TODO}>{(item) => <Row item={item} />}</For></scrollbox>
      </Section>
      <Section kit={kit} id="mcp" title="MCP" right={(folded) => (folded ? words(MCP) : meter(MCP))}>
        <scrollbox height={6}><For each={MCP}>{(item) => <Row item={item} />}</For></scrollbox>
      </Section>
      <Section kit={kit} id="agents" title="Agents & shells" right={(folded) => (folded ? words(AGENTS) : meter(AGENTS))}>
        <scrollbox height={6}><For each={AGENTS}>{(item) => <Row item={item} />}</For></scrollbox>
      </Section>
    </>
  );
}
