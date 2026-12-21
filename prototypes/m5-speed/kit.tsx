// PROTOTYPE. Colors, number forms, and rows that all variants use.
import type { MouseEvent, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import type { View } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean };
export const LIVE = ['~', 'moving mark', '~ and moving mark', 'yellow value'] as const;
export const LABELS = ['TTFT, PP, TG', 'words'] as const;
export type Look = { readonly live: (typeof LIVE)[number]; readonly words: boolean; readonly frame: number };
export type Input = { readonly view: View; readonly look: Look };
export type Variant = {
  readonly name: string;
  readonly body: (props: Input & { readonly theme: any }) => JSX.Element;
  // The right side of the title row.
  readonly expanded: (input: Input) => ReadonlyArray<Part>;
  readonly folded: (input: Input) => ReadonlyArray<Part>;
};
export const WIDTH = 37;
// The body starts 2 columns to the right.
export const BODY = WIDTH - 2;
export const NONE = '–';

export function color(theme: any, name: Tone): RGBA {
  if (name === 'accent') return theme.hue.accent[500];
  if (name === 'base' || name === 'muted' || name === 'faint') return theme.text[name];
  return theme.text.feedback[name].base;
}
export const click = (run: () => void) => (event: MouseEvent): void => {
  if (event.button === 0) run();
};
export const label = (look: Look, id: 'ttft' | 'pp' | 'tg'): string =>
  look.words ? { ttft: 'first token', pp: 'prompt', tg: 'reply' }[id] : id.toUpperCase();
export const seconds = (ms: number | undefined): string => (ms === undefined ? NONE : `${(ms / 1000).toFixed(1)}s`);
export function rate(value: number | undefined, unit = ' t/s'): string {
  if (value === undefined) return NONE;
  return `${Math.round(value) < 1000 ? Math.round(value) : `${(value / 1000).toFixed(1)}k`}${unit}`;
}
// The moving mark of the shared parts, with 2 spaces after it.
export function mark({ view, look }: Input): ReadonlyArray<Part> {
  return view.running && look.live.includes('mark')
    ? [{ text: `${String.fromCodePoint(0xf0a9e + look.frame)}  `, tone: 'warning' }]
    : [];
}
// TG with the sign of the live estimate.
export function tg({ view, look }: Input, tone: Tone = 'base', unit = ' t/s'): Part {
  const estimate = view.stats.estimate && view.stats.tg !== undefined;
  return {
    text: `${estimate && look.live.includes('~') ? '~' : ''}${rate(view.stats.tg, unit)}`,
    tone: estimate && look.live === 'yellow value' ? 'warning' : tone,
  };
}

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
