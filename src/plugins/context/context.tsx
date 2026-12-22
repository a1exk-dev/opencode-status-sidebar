import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createMemo, For, Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import { Percentage } from '../../parts/percentage.tsx';
import type { SessionData } from '../../session-data.ts';
import type { SidebarTheme } from '../../theme.ts';
import { createWidth } from '../../width.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { barCells } from './bar-cells.ts';
import { shortNumber } from './short-number.ts';
import type { PartTokens, Usage } from './usage.ts';
import { contextUsage } from './usage.ts';

type Part = {
  readonly key: keyof PartTokens;
  readonly glyph: string;
  readonly name: string;
  readonly color: (theme: SidebarTheme) => RGBA;
};

// The parts in the sequence of the bar and of the rows.
const PARTS: ReadonlyArray<Part> = [
  { key: 'cache', glyph: '█', name: 'from the cache', color: ({ hue }) => hue.accent[500] },
  { key: 'input', glyph: '▓', name: 'new input', color: ({ text }) => text.feedback.warning.base },
  { key: 'reply', glyph: '▒', name: 'last reply', color: ({ text }) => text.feedback.success.base },
];
const EMPTY = '░';
// Marks the values of an older reply.
const OLD = '~';

const NO_TOKENS: PartTokens = { cache: 0, input: 0, reply: 0 };

const totalOf = ({ cache, input, reply }: PartTokens): number => cache + input + reply;

// The tokens in the context window and the limit of the model.
export function contextPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls `render`, `count`, and `summary` inside the error boundary of the Sidebar plugin. Each of them
  // makes its own memo, so an error in the usage stays inside that boundary.
  const createUsage = (): (() => Usage) => createMemo(() => contextUsage(session));
  const titleValues = (): JSX.Element => {
    const usage = createUsage();
    return <TitleValues usage={usage()} />;
  };
  return {
    id: 'context',
    title: 'Context',
    render: (): JSX.Element => {
      const usage = createUsage();
      return <Body usage={usage()} />;
    },
    count: titleValues,
    summary: titleValues,
  };
}

function TitleValues(props: { readonly usage: Usage }): JSX.Element {
  const parts = useParts();
  return (
    <>
      <Show when={props.usage.compacted}>
        <text flexShrink={0} wrapMode="none" fg={parts.theme.text.muted}>
          compacted
        </text>
      </Show>
      <Show when={!props.usage.compacted}>
        <Amount usage={props.usage} />
      </Show>
    </>
  );
}

// The total, the limit, and the percentage. With no known limit, only the total.
function Amount(props: { readonly usage: Usage }): JSX.Element {
  const parts = useParts();
  const total = (): number => totalOf(props.usage.parts ?? NO_TOKENS);
  const mark = (): string => (props.usage.old ? OLD : '');
  const amount = (): string => {
    const { limit } = props.usage;
    const tokens = `${mark()}${shortNumber(total())}`;
    return limit === undefined ? tokens : `${tokens} / ${shortNumber(limit)}  `;
  };
  return (
    <>
      <text flexShrink={0} wrapMode="none" fg={parts.theme.text.muted}>
        {amount()}
      </text>
      <Show when={props.usage.limit}>
        {(limit: () => number): JSX.Element => (
          <Percentage value={Math.round((total() / limit()) * 100)} prefix={mark()} />
        )}
      </Show>
    </>
  );
}

function Body(props: { readonly usage: Usage }): JSX.Element {
  const parts = useParts();
  return (
    <>
      <Show when={props.usage.limit === undefined}>
        <text fg={parts.theme.text.muted}>no limit known</text>
      </Show>
      <Show when={props.usage.limit}>
        {(limit: () => number): JSX.Element => (
          <Bar parts={props.usage.parts ?? NO_TOKENS} limit={limit()} />
        )}
      </Show>
      <Show when={props.usage.parts}>
        {(tokens: () => PartTokens): JSX.Element => (
          <For each={PARTS}>
            {(part): JSX.Element => <PartRow part={part} tokens={tokens()[part.key]} />}
          </For>
        )}
      </Show>
    </>
  );
}

// The parts across the full width of the body. The full width is the limit of the model.
function Bar(props: { readonly parts: PartTokens; readonly limit: number }): JSX.Element {
  const parts = useParts();
  const measured = createWidth(0);
  const segments = createMemo(() => {
    const width = measured.width();
    const cells = barCells(
      PARTS.map(({ key }) => props.parts[key]),
      props.limit,
      width,
    );
    const used = cells.reduce((sum, count) => sum + count, 0);
    return [
      ...PARTS.map(({ glyph, color }, index) => ({
        text: glyph.repeat(cells[index] ?? 0),
        color: color(parts.theme),
      })),
      { text: EMPTY.repeat(Math.max(0, width - used)), color: parts.theme.text.faint },
      // OpenTUI draws an empty text as 1 column.
    ].filter(({ text }) => text !== '');
  });
  return (
    <box
      flexDirection="row"
      width="100%"
      height={1}
      overflow="hidden"
      onSizeChange={measured.onSizeChange}
    >
      <For each={segments()}>
        {(segment): JSX.Element => (
          <text flexShrink={0} wrapMode="none" fg={segment.color}>
            {segment.text}
          </text>
        )}
      </For>
    </box>
  );
}

// The glyph of the part in the bar, the name, and the tokens at the right edge.
function PartRow(props: { readonly part: Part; readonly tokens: number }): JSX.Element {
  const parts = useParts();
  return (
    <box flexDirection="row" width="100%" height={1}>
      <text flexShrink={0} wrapMode="none" fg={props.part.color(parts.theme)}>
        {`${props.part.glyph} `}
      </text>
      <text flexGrow={1} flexShrink={1} wrapMode="none" truncate fg={parts.theme.text.muted}>
        {props.part.name}
      </text>
      <text flexShrink={0} marginLeft={1} wrapMode="none" fg={parts.theme.text.base}>
        {shortNumber(props.tokens)}
      </text>
    </box>
  );
}
