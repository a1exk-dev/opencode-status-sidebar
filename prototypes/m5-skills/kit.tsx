// PROTOTYPE. Colors, marks, and rows that all variants use.
import { type MouseEvent, type RGBA, TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import type { List, Skill } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent' | number;
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean };
export const DETAILS = ['source', 'tokens', 'uses', 'nothing'] as const;
export const SUBAGENTS = ['mixed in', 'agent name', 'hidden'] as const;
export const ORDERS = ['newest first', 'first use first', 'A to Z'] as const;
export const ICONS = ['outline', 'filled', 'places', 'outline, colored', 'filled, colored'] as const;
export const FOLDED = ['each source', '1 total'] as const;
export const EMPTY = ['text row', 'title row only', 'no Sidebar plugin'] as const;
export type Look = { readonly detail: (typeof DETAILS)[number]; readonly subagents: (typeof SUBAGENTS)[number]; readonly icons: (typeof ICONS)[number]; readonly folded: (typeof FOLDED)[number]; readonly frame: number };
export type Input = List & { readonly look: Look };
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
export const CAP = 4;

export function color(theme: any, name: Tone): RGBA {
  // A number is a categorical color of the theme.
  if (typeof name === 'number') return theme.categorical[name % theme.categorical.length][500];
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
export const short = (tokens: number): string => `~${(tokens / 1000).toFixed(1)}k`;
export const sum = (skills: ReadonlyArray<Skill>): number => skills.reduce((total, skill) => total + skill.tokens, 0);

export function mark(skill: Skill, look: Look): Part {
  if (skill.state === 'loading') return { text: `${String.fromCodePoint(0xf0a9e + look.frame)}  `, tone: 'warning' };
  if (skill.state === 'failed') return { text: '\u{f0159}  ', tone: 'error' };
  return { text: '\u{f1a27}  ', tone: 'muted' };
}
export function detail(skill: Skill, look: Look): string {
  if (skill.state === 'failed') return 'failed';
  if (look.subagents === 'agent name' && !skill.by.includes('main')) return `@${skill.by[0]}`;
  if (look.detail === 'source') return skill.source;
  if (look.detail === 'tokens') return short(skill.tokens);
  return look.detail === 'uses' && skill.by.length > 1 ? `×${skill.by.length}` : '';
}
// A source that is not in this list is the name of an MCP server.
const SOURCES = ['user', 'project', 'built-in', 'mcp', 'config', 'url'] as const;
const sourceOf = (skill: Skill): (typeof SOURCES)[number] => SOURCES.find((source) => source === skill.source) ?? 'mcp';
const GLYPHS = {
  outline: { user: '\u{f0013}', project: '\u{f0256}', 'built-in': '\u{f01a7}', mcp: '\u{f1425}', config: '\u{f08bb}', url: '\u{f059f}' },
  filled: { user: '\u{f0004}', project: '\u{f024b}', 'built-in': '\u{f01a6}', mcp: '\u{f06a5}', config: '\u{f0493}', url: '\u{f059f}' },
  places: { user: '\u{f06a1}', project: '\u{f062c}', 'built-in': '\u{f1545}', mcp: '\u{f048d}', config: '\u{f08bb}', url: '\u{f0339}' },
} as const;
// Variant D2: the icon of the source replaces the ring.
export const icon = (skill: Skill, look: Look): Part =>
  skill.state === 'used'
    ? {
        text: `${GLYPHS[look.icons.split(',')[0] as keyof typeof GLYPHS][sourceOf(skill)]}  `,
        tone: look.icons.endsWith('colored') ? SOURCES.indexOf(sourceOf(skill)) : 'muted',
      }
    : mark(skill, look);
export function sources(input: Input): ReadonlyArray<Part> {
  if (input.look.folded === '1 total') return tally(input);
  const state = (['loading', 'failed'] as const)
    .map((each) => input.used.filter((skill) => skill.state === each))
    .filter((group) => group.length > 0)
    .map((group): Part => ({ text: `${mark(group[0]!, input.look).text}${group.length}`, tone: mark(group[0]!, input.look).tone }));
  const own = SOURCES.map((source) => input.used.filter((skill) => skill.state === 'used' && sourceOf(skill) === source))
    .filter((group) => group.length > 0)
    .map((group): Part => ({ text: `${icon(group[0]!, input.look).text}${group.length}`, tone: icon(group[0]!, input.look).tone }));
  const all = [...state, ...own];
  // The title takes 9 columns. When the wide form has no room, each gap gets 1 column shorter.
  const wide = all.map((part, index) => ({ ...part, text: `${index ? '  ' : ''}${part.text}` }));
  const width = wide.reduce((total, part) => total + [...part.text].length, 0);
  if (width <= WIDTH - 10) return wide;
  const narrow = all.map((part, index) => ({ ...part, text: `${index ? ' ' : ''}${part.text.replace('  ', ' ')}` }));
  return narrow.reduce((total, part) => total + [...part.text].length, 0) <= WIDTH - 10 ? narrow : tally(input);
}
// The folded title row: 1 mark and 1 count for each state.
export function tally({ used, look }: Input): ReadonlyArray<Part> {
  return (['loading', 'used', 'failed'] as const)
    .map((state) => used.filter((skill) => skill.state === state))
    .filter((own) => own.length > 0)
    .map((own, index) => ({ text: `${index ? '  ' : ''}${mark(own[0]!, look).text}${own.length}`, tone: mark(own[0]!, look).tone }));
}

// One row: parts at the left and parts at the right. An empty <text> takes 1 column, so it is not drawn.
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
// The detail stays complete, and the end of the name gets shorter.
export function Item(props: { readonly theme: any; readonly skill: Skill; readonly look: Look; readonly right?: string; readonly tone?: Tone; readonly width?: number; readonly mark?: Part }): JSX.Element {
  const right = () => props.right ?? detail(props.skill, props.look);
  const room = () => (props.width ?? BODY) - 3 - (right() ? right().length + 1 : 0);
  return (
    <Row theme={props.theme}
      left={[props.mark ?? mark(props.skill, props.look), { text: cut(props.skill.name, room()), tone: props.tone ?? 'base' }]}
      right={[{ text: right(), tone: props.skill.state === 'failed' ? 'error' : props.tone === 'faint' ? 'faint' : 'muted' }]} />
  );
}
export const More = (props: { readonly theme: any; readonly open: boolean; readonly toggle: () => void }): JSX.Element => (
  <box width="100%" onMouseDown={click(props.toggle)}>
    <Row theme={props.theme} left={[]} right={[{ text: props.open ? '↑ less' : '↓ more', tone: 'muted' }]} />
  </box>
);
