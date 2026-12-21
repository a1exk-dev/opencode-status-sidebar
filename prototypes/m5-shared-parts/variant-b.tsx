// PROTOTYPE variant B: plain Unicode, quiet colors, plain text in the title row. No row limit: the sidebar scrolls.
import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import { AGENTS, type Item, MCP, type State, TODO } from './data.ts';
import { click, createFrame, cutEnd, type Kit, Section, tone, type Tone } from './kit.tsx';

const BRAILLE = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const MARKS: Record<State, { glyph: string; tone: Tone }> = {
  done: { glyph: '✓', tone: 'success' },
  waiting: { glyph: '○', tone: 'muted' },
  progress: { glyph: '●', tone: 'accent' },
  failed: { glyph: '✗', tone: 'error' },
  off: { glyph: '–', tone: 'faint' },
};

export function VariantB(props: { readonly kit: Kit }): JSX.Element {
  const kit = props.kit;
  const frame = createFrame(kit, 12.5, 10, 0);
  const mark = (state: State): string =>
    state === 'progress' && kit.motion() ? (BRAILLE[frame()] ?? '') : MARKS[state].glyph;
  // The name stays complete up to 24 columns. The detail gets shorter first.
  const Row = (row: { item: Item }): JSX.Element => (
    <box flexDirection="row" width="100%">
      <text flexShrink={0} fg={tone(kit, MARKS[row.item.state].tone)}>{`${mark(row.item.state)} `}</text>
      <text flexShrink={row.item.detail ? 0 : 1} maxWidth={row.item.detail ? 24 : 33} wrapMode="none" truncate
        fg={tone(kit, row.item.state === 'progress' ? 'base' : row.item.state === 'off' ? 'faint' : 'muted')}>
        {row.item.name}
      </text>
      <Show when={row.item.detail}>
        <box flexGrow={1} flexShrink={1} flexDirection="row" justifyContent="flex-end" paddingLeft={1}>
          <text flexShrink={1} wrapMode="none" truncate fg={tone(kit, row.item.state === 'failed' ? 'error' : 'faint')}>
            {cutEnd(row.item.detail ?? '', 32 - Math.min(24, row.item.name.length))}
          </text>
        </box>
      </Show>
    </box>
  );
  const plain = (text: string): JSX.Element => <text fg={tone(kit, 'muted')}>{text}</text>;
  // Folded: the moving mark is in front of the text while work is in progress.
  const live = (folded: boolean, text: string): JSX.Element => (
    <>
      <Show when={folded}><text fg={tone(kit, 'accent')}>{`${mark('progress')} `}</text></Show>
      {plain(text)}
    </>
  );
  const filled = (): number => Math.round((35 * kit.percent()) / 100);
  const level = (): Tone => (kit.percent() < 80 ? 'base' : kit.percent() < 95 ? 'warning' : 'error');
  return (
    <>
      <Section kit={kit} id="context" title="Context" right={() => plain(`${kit.percent()}%`)}>
        <box flexDirection="row" onMouseDown={click(kit.nextPercent)}>
          <text fg={tone(kit, level())}>{'█'.repeat(filled())}</text>
          <text fg={tone(kit, 'faint')}>{'░'.repeat(35 - filled())}</text>
        </box>
        <text fg={tone(kit, 'muted')}>{`${kit.percent() * 2}k / 200k tokens`}</text>
      </Section>
      <Section kit={kit} id="todo" title="Todo" right={(folded) => live(folded, '3 of 12')}>
        <For each={TODO}>{(item) => <Row item={item} />}</For>
      </Section>
      <Section kit={kit} id="mcp" title="MCP" right={(folded) => live(folded, '2 of 5, 1 failed')}>
        <For each={MCP}>{(item) => <Row item={item} />}</For>
      </Section>
      <Section kit={kit} id="agents" title="Agents & shells" right={(folded) => live(folded, '2 running')}>
        <For each={AGENTS}>{(item) => <Row item={item} />}</For>
      </Section>
    </>
  );
}
