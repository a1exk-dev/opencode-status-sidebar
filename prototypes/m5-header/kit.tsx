// PROTOTYPE. Colors and text helpers that all variants use.
import type { MouseEvent, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { For } from 'solid-js';
import type { Git, Repo } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean };
export type HeaderProps = { readonly theme: any; readonly git: Git };
export const WIDTH = 37;

export function color(theme: any, name: Tone): RGBA {
  if (name === 'accent') return theme.hue.accent[500];
  if (name === 'base' || name === 'muted' || name === 'faint') return theme.text[name];
  return theme.text.feedback[name].base;
}
export const click = (run: () => void) => (event: MouseEvent): void => {
  if (event.button === 0) run();
};
export const cutEnd = (text: string, width: number): string => (text.length <= width ? text : `${text.slice(0, width - 1)}…`);
export const cutStart = (text: string, width: number): string => (text.length <= width ? text : `…${text.slice(1 - width)}`);
// ~/Projects/clients/a/b changes to ~/P/c/a/b: the last folder stays complete.
export function initials(path: string, width: number): string {
  const parts = path.split('/');
  for (let i = 0; i < parts.length - 1 && parts.join('/').length > width; i++) {
    const part = parts[i] ?? '';
    parts[i] = part.slice(0, part.startsWith('.') ? 2 : 1);
  }
  return cutStart(parts.join('/'), width);
}
export const partsWidth = (parts: ReadonlyArray<Part>): number => parts.reduce((sum, part) => sum + part.text.length, 0);

// One row: parts at the left and parts at the right.
export function Row(props: { readonly theme: any; readonly left: ReadonlyArray<Part>; readonly right?: ReadonlyArray<Part> }): JSX.Element {
  const draw = (parts: ReadonlyArray<Part>): JSX.Element => (
    <For each={parts.filter((part) => part.text !== "")}>
      {(part) => (
        <text flexShrink={0} wrapMode="none" fg={color(props.theme, part.tone)}>
          {part.bold ? <b>{part.text}</b> : part.text}
        </text>
      )}
    </For>
  );
  return (
    <box flexDirection="row" width="100%" height={1}>
      {draw(props.left)}
      <box flexGrow={1} />
      {draw(props.right ?? [])}
    </box>
  );
}

// The counts as symbols, the same as in claude-tui. `zeros` also shows an ahead or behind of 0.
export function symbols(repo: Repo, zeros: boolean, gap: string): Array<Part> {
  const all: Array<Part | undefined> = [
    repo.ahead !== undefined && (zeros || repo.ahead) ? { text: `↑${repo.ahead}`, tone: 'base' } : undefined,
    repo.behind !== undefined && (zeros || repo.behind) ? { text: `↓${repo.behind}`, tone: 'base' } : undefined,
    repo.staged ? { text: `+${repo.staged}`, tone: 'success' } : undefined,
    repo.modified ? { text: `!${repo.modified}`, tone: 'warning' } : undefined,
    repo.untracked ? { text: `?${repo.untracked}`, tone: 'muted' } : undefined,
    repo.stashes ? { text: `≡${repo.stashes}`, tone: 'accent' } : undefined,
  ];
  return all
    .filter((part) => part !== undefined)
    .map((part, index) => (index === 0 ? part : { ...part, text: `${gap}${part.text}` }));
}

// Up to 2 rows. A break is after a slash when the first row has one, else at the last column.
// A path that needs more rows loses its start.
export function wrapPath(path: string, width: number): Array<string> {
  if (path.length <= width) return [path];
  const slash = path.lastIndexOf('/', width - 1);
  const at = slash > 0 && path.length - slash - 1 <= width && slash > 1 ? slash + 1 : width;
  if (path.length - at <= width) return [path.slice(0, at), path.slice(at)];
  // From the end: the last row holds the folders that fit, and the first row holds the text before them.
  let cut = path.length - width;
  const next = path.indexOf('/', cut - 1);
  if (next >= 0 && next < path.length - 1) cut = next + 1;
  return [cutStart(path.slice(0, cut), width), path.slice(cut)];
}
// Up to 2 rows. The second row loses its end.
export const wrapEnd = (text: string, width: number): Array<string> =>
  text.length <= width ? [text] : [text.slice(0, width), cutEnd(text.slice(width), width)];
