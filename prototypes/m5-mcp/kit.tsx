// PROTOTYPE. Colors, marks, and rows that all variants use. The marks come from the shared parts (#79).
import { type MouseEvent, type RGBA, TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import { type Server, type State, STATES } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean };
export const DETAILS = ['source · tools', 'source', 'tools', 'state', 'only problems'] as const;
export const ORDERS = ['A to Z', 'problems first'] as const;
export const DISABLED = ['in the list', 'last', 'behind 1 row', 'hidden'] as const;
export const ERRORS = ['on a click', '1 row', 'full text', 'never'] as const;
// The switchers of variant C2.
export const CALLS = ['1 row for each tool', '1 row for each call', 'only the running tools'] as const;
export const START = ['open while a tool runs', 'folded', 'open'] as const;
export const SIGNS = ['+ and −', 'no sign'] as const;
export const SORTS = ['problems, running, A to Z', 'problems, A to Z', 'most calls first'] as const;
export const EMPTY = ['text row', 'title row only', 'no Sidebar plugin'] as const;
export type Look = {
  readonly detail: (typeof DETAILS)[number];
  readonly disabled: (typeof DISABLED)[number];
  readonly errors: (typeof ERRORS)[number];
  readonly calls: (typeof CALLS)[number];
  readonly start: (typeof START)[number];
  readonly signs: (typeof SIGNS)[number];
  readonly sort: (typeof SORTS)[number];
  readonly frame: number;
};
export type Input = { readonly servers: ReadonlyArray<Server>; readonly look: Look };
export type Body = Input & { readonly theme: any; readonly open: boolean; readonly toggle: () => void };
export type Variant = {
  readonly name: string;
  readonly body: (props: Body) => JSX.Element;
  readonly expanded: (input: Input) => ReadonlyArray<Part>;
  readonly folded: (input: Input) => ReadonlyArray<Part>;
};
export const WIDTH = 37;
export const BODY = WIDTH - 2;
export const CAP = 4;

export function color(theme: any, name: Tone): RGBA {
  if (name === 'accent') return theme.hue.accent[500];
  if (name === 'base' || name === 'muted' || name === 'faint') return theme.text[name];
  return theme.text.feedback[name].base;
}
export const click = (run: () => void) => (event: MouseEvent): void => {
  if (event.button !== 0) return;
  event.stopPropagation();
  run();
};
export const cut = (text: string, width: number): string => (text.length <= width ? text : `${text.slice(0, width - 1)}…`);

const MARKS: Record<State, Part> = {
  failed: { text: '\u{f0159}  ', tone: 'error' },
  needs_auth: { text: '\u{f0028}  ', tone: 'warning' },
  pending: { text: '\u{f043e}  ', tone: 'warning' },
  connected: { text: '\u{f05e1}  ', tone: 'success' },
  disabled: { text: '\u{f0377}  ', tone: 'faint' },
};
export const WORDS: Record<State, string> = { failed: 'failed', needs_auth: 'sign in', pending: 'connecting', connected: 'connected', disabled: 'off' };
export const moving = (look: Look): Part => ({ text: `${String.fromCodePoint(0xf0a9e + look.frame)}  `, tone: 'warning' });
export const mark = (server: Server, look: Look): Part => (server.busy.length ? moving(look) : MARKS[server.state]);
export const plural = (count: number): string => `${count} ${count === 1 ? 'tool' : 'tools'}`;
export const tone = (server: Server): Tone => (server.state === 'connected' ? 'muted' : MARKS[server.state].tone);

export function detail(server: Server, look: Look): ReadonlyArray<Part> {
  const word: Part = { text: WORDS[server.state], tone: tone(server) };
  const live = server.state === 'connected';
  if (look.detail === 'state') return [word];
  if (look.detail === 'only problems') return live ? [] : [word];
  if (look.detail === 'source') return [{ text: server.source, tone: 'muted' }];
  if (look.detail === 'tools') return live ? [{ text: plural(server.tools), tone: 'muted' }] : [word];
  return [{ text: `${server.source} · `, tone: 'muted' }, live ? { text: plural(server.tools), tone: 'muted' } : word];
}
export const count = ({ servers }: Input): ReadonlyArray<Part> => [{ text: `${servers.filter((server) => server.state === 'connected').length}/${servers.length}`, tone: 'muted' }];
// The folded title row: the running calls, then 1 mark and 1 count for each state.
export function tally({ servers, look }: Input, only: ReadonlyArray<State> = ['connected', 'needs_auth', 'pending', 'failed', 'disabled']): ReadonlyArray<Part> {
  const busy = servers.filter((server) => server.busy.length > 0).length;
  const parts = [
    ...(busy ? [{ ...moving(look), text: `${moving(look).text}${busy}` }] : []),
    ...only.map((state) => ({ own: servers.filter((server) => server.state === state && !server.busy.length).length, state }))
      .filter(({ own }) => own > 0)
      .map(({ own, state }) => ({ text: `${MARKS[state].text}${own}`, tone: MARKS[state].tone })),
  ];
  return parts.map((part, index) => ({ ...part, text: `${index ? '  ' : ''}${part.text}` }));
}
export const problemsFirst = (servers: ReadonlyArray<Server>): ReadonlyArray<Server> => servers.toSorted((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state));

// An empty <text> takes 1 column, so it is not drawn.
export function Row(props: { readonly theme: any; readonly left: ReadonlyArray<Part>; readonly right?: ReadonlyArray<Part> }): JSX.Element {
  const Parts = (own: { parts: ReadonlyArray<Part> }): JSX.Element => (
    <For each={own.parts.filter((part) => part.text !== '')}>
      {(part) => (
        <text flexShrink={0} wrapMode="none" fg={color(props.theme, part.tone)} attributes={part.bold ? TextAttributes.BOLD : 0}>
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
export function Item(props: { readonly theme: any; readonly server: Server; readonly look: Look; readonly right?: ReadonlyArray<Part>; readonly mark?: Part; readonly tone?: Tone }): JSX.Element {
  const right = () => props.right ?? detail(props.server, props.look);
  const size = () => right().reduce((total, part) => total + part.text.length, 0);
  return (
    <Row theme={props.theme} right={right()}
      left={[props.mark ?? mark(props.server, props.look), { text: cut(props.server.name, BODY - 3 - (size() ? size() + 1 : 0)), tone: props.tone ?? (props.server.state === 'disabled' ? 'muted' : 'base') }]} />
  );
}
// Text below a row, in the column of the name.
export const Below = (props: { readonly theme: any; readonly text: string; readonly full: boolean; readonly tone?: Tone }): JSX.Element => (
  <box paddingLeft={3} width="100%">
    <text wrapMode={props.full ? 'word' : 'none'} fg={color(props.theme, props.tone ?? 'muted')}>{props.full ? props.text : cut(props.text, BODY - 3)}</text>
  </box>
);
export const More = (props: { readonly theme: any; readonly open: boolean; readonly toggle: () => void }): JSX.Element => (
  <box width="100%" onMouseDown={click(props.toggle)}>
    <Row theme={props.theme} left={[]} right={[{ text: props.open ? '↑ less' : '↓ more', tone: 'muted' }]} />
  </box>
);
export const Opener = (props: { readonly theme: any; readonly text: string; readonly open: boolean; readonly toggle: () => void }): JSX.Element => (
  <box width="100%" onMouseDown={click(props.toggle)}>
    <Row theme={props.theme} left={[{ text: props.text, tone: 'muted' }]} right={[{ text: props.open ? '−' : '+', tone: 'muted' }]} />
  </box>
);
