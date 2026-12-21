// PROTOTYPE. Colors, number forms, and rows that all variants use.
import type { MouseEvent, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import type { Usage } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean };
export type Variant = {
  readonly name: string;
  readonly body: (props: { readonly theme: any; readonly usage: Usage }) => JSX.Element;
  // The right side of the title row.
  readonly expanded: (usage: Usage) => ReadonlyArray<Part>;
  readonly folded: (usage: Usage) => ReadonlyArray<Part>;
};
export const WIDTH = 37;
// The body starts 2 columns to the right.
export const BODY = WIDTH - 2;

export function color(theme: any, name: Tone): RGBA {
  if (name === 'accent') return theme.hue.accent[500];
  if (name === 'base' || name === 'muted' || name === 'faint') return theme.text[name];
  return theme.text.feedback[name].base;
}
export const click = (run: () => void) => (event: MouseEvent): void => {
  if (event.button === 0) run();
};
export const total = (usage: Usage): number =>
  usage.tokens ? usage.tokens.cached + usage.tokens.input + usage.tokens.output : 0;
export const percent = (usage: Usage): number | undefined =>
  usage.limit ? Math.round((100 * total(usage)) / usage.limit) : undefined;
export const level = (value: number): Tone => (value < 50 ? 'success' : value < 85 ? 'warning' : 'error');
export const full = (tokens: number): string => tokens.toLocaleString('en-US');
// 940, 1.1k, 18.4k, 200k, 1M
export function short(tokens: number): string {
  if (tokens < 1000) return String(tokens);
  const [value, unit] = tokens < 999_500 ? [tokens / 1000, 'k'] : [tokens / 1_000_000, 'M'];
  return `${+value.toFixed(value < 100 ? 1 : 0)}${unit}`;
}
export const cells = (value: number, width: number): number =>
  Math.round((width * Math.min(100, Math.max(0, value))) / 100);

// One row: parts at the left and parts at the right. An empty <text> takes 1 column, so it is not drawn.
export function Row(props: { readonly theme: any; readonly left: ReadonlyArray<Part>; readonly right?: ReadonlyArray<Part> }): JSX.Element {
  const Parts = (own: { parts: ReadonlyArray<Part> }): JSX.Element => (
    <For each={own.parts.filter((part) => part.text !== '')}>
      {(part) => (
        <text flexShrink={0} wrapMode="none" fg={color(props.theme, part.tone)}>
          {part.bold ? <b>{part.text}</b> : part.text}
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
