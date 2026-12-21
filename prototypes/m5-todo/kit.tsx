// PROTOTYPE. Colors, marks, and rows that all variants use.
import { type MouseEvent, type RGBA, TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import type { Status, Todo } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean; readonly strike?: boolean };
export const ORDERS = ['follows the work', 'list order', 'open items first'] as const;
export const CANCELLED = ['struck through', 'mark only', 'hidden'] as const;
export const HINTS = ['a "more" row', 'none'] as const;
export const EMPTY = ['text row', 'title row only', 'no Sidebar plugin'] as const;
export type Look = { readonly order: (typeof ORDERS)[number]; readonly cancelled: (typeof CANCELLED)[number]; readonly hint: boolean; readonly frame: number };
export type Input = { readonly items: ReadonlyArray<Todo>; readonly look: Look };
export type Variant = {
  readonly name: string;
  readonly body: (props: Input & { readonly theme: any; readonly open: boolean; readonly toggle: () => void }) => JSX.Element;
  // The right side of the title row.
  readonly expanded: (input: Input) => ReadonlyArray<Part>;
  readonly folded: (input: Input) => ReadonlyArray<Part>;
};
export const WIDTH = 37;
// The body starts 2 columns to the right.
export const BODY = WIDTH - 2;
export const CAP = 8;

export function color(theme: any, name: Tone): RGBA {
  if (name === 'accent') return theme.hue.accent[500];
  if (name === 'base' || name === 'muted' || name === 'faint') return theme.text[name];
  return theme.text.feedback[name].base;
}
export const click = (run: () => void) => (event: MouseEvent): void => {
  if (event.button === 0) run();
};
export const cut = (text: string, width: number): string => (text.length <= width ? text : `${text.slice(0, width - 1)}…`);
export const count = (items: ReadonlyArray<Todo>, status: Status): number => items.filter((item) => item.status === status).length;
// A cancelled item is not a part of the total.
export const progress = (items: ReadonlyArray<Todo>): string => `${count(items, 'completed')}/${items.length - count(items, 'cancelled')}`;

export const TONES: Record<Status, Tone> = { completed: 'success', in_progress: 'warning', pending: 'faint', cancelled: 'faint' };
export function mark(status: Status, look: Look): Part {
  const glyph = { completed: '\u{f0133}', pending: '\u{f0130}', cancelled: '\u{f0377}', in_progress: String.fromCodePoint(0xf0a9e + look.frame) }[status];
  return { text: `${glyph}  `, tone: TONES[status] };
}
export const nameOf = (item: Todo, look: Look, width = BODY - 3): Part => ({
  text: cut(item.content, width),
  tone: item.status === 'in_progress' ? 'base' : item.status === 'cancelled' ? 'faint' : 'muted',
  strike: item.status === 'cancelled' && look.cancelled === 'struck through',
});
export function tally({ items, look }: Input): ReadonlyArray<Part> {
  return (['in_progress', 'completed', 'pending', 'cancelled'] as const)
    .filter((status) => count(items, status) > 0)
    .map((status, index) => ({ text: `${index ? '  ' : ''}${mark(status, look).text}${count(items, status)}`, tone: TONES[status] }));
}

// One row: parts at the left and parts at the right. An empty <text> takes 1 column, so it is not drawn.
export function Row(props: { readonly theme: any; readonly left: ReadonlyArray<Part>; readonly right?: ReadonlyArray<Part> }): JSX.Element {
  const Parts = (own: { parts: ReadonlyArray<Part> }): JSX.Element => (
    <For each={own.parts.filter((part) => part.text !== '')}>
      {(part) => (
        <text flexShrink={0} wrapMode="none" fg={color(props.theme, part.tone)}
          attributes={(part.bold ? TextAttributes.BOLD : 0) | (part.strike ? TextAttributes.STRIKETHROUGH : 0)}>
          {part.text}
        </text>
      )}
    </For>
  );
  return (
    <box flexDirection="row" width="100%" height={1}>
      <Parts parts={props.left} />
      <box flexGrow={1} />
      <Parts parts={props.right ?? []} />
    </box>
  );
}
export function Item(props: { readonly theme: any; readonly item: Todo; readonly look: Look }): JSX.Element {
  return <Row theme={props.theme} left={[mark(props.item.status, props.look), nameOf(props.item, props.look)]} />;
}
// The complete name of an item, on as many rows as it needs.
export function Wrapped(props: { readonly theme: any; readonly item: Todo; readonly look: Look }): JSX.Element {
  return (
    <box flexDirection="row" width="100%">
      <text flexShrink={0} width={3} fg={color(props.theme, TONES[props.item.status])}>{mark(props.item.status, props.look).text}</text>
      <text flexGrow={1} flexShrink={1} wrapMode="word" fg={color(props.theme, 'base')}>{props.item.content}</text>
    </box>
  );
}
