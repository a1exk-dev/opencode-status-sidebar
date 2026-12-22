// PROTOTYPE. Colors, marks, and rows that all variants use. The marks come from the shared parts (#79).
import { type MouseEvent, type RGBA, TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal, For, Show } from 'solid-js';
import type { State, Task } from './data.ts';

export type Tone = 'base' | 'muted' | 'faint' | 'success' | 'warning' | 'error' | 'accent';
export type Part = { readonly text: string; readonly tone: Tone; readonly bold?: boolean };
export const DETAILS = ['type · time', 'time', 'type'] as const;
export const NESTS = ['└ below the parent', 'indent below the parent', 'flat, newest last', 'only a count'] as const;
export const FRONTS = ['hidden', 'shown'] as const;
export const REASONS = ['1 row below', 'full text below', 'in place of the type', 'hidden'] as const;
export const KEEPS = ['full session, 4 and more', 'full session, all', 'the last 10 minutes'] as const;
export const FOLDS = ['running, failed', 'running, failed, done', 'subagents, shells'] as const;
export const EMPTIES = ['text row', 'no Sidebar plugin'] as const;
export type Look = {
  readonly detail: (typeof DETAILS)[number];
  readonly nest: (typeof NESTS)[number];
  readonly reason: (typeof REASONS)[number];
  readonly keep: (typeof KEEPS)[number];
  readonly fold: (typeof FOLDS)[number];
  readonly frame: number;
};
export type Input = { readonly tasks: ReadonlyArray<Task>; readonly look: Look };
export type Body = Input & { readonly theme: any; readonly go: (task: Task) => void };
export type Variant = { readonly name: string; readonly rows: (props: Body) => JSX.Element };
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
export const size = (parts: ReadonlyArray<Part>): number => parts.reduce((total, part) => total + [...part.text].length, 0);
export const cut = (text: string, width: number): string => (text.length <= width ? text : `${text.slice(0, Math.max(0, width - 1)).trimEnd()}…`);
export function time(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const two = (value: number) => String(value).padStart(2, '0');
  return seconds < 3600 ? `${Math.floor(seconds / 60)}m ${two(seconds % 60)}s` : `${Math.floor(seconds / 3600)}h ${two(Math.floor(seconds / 60) % 60)}m`;
}
const MARKS: Record<Exclude<State, 'running'>, Part> = {
  done: { text: '\u{f0133}  ', tone: 'success' },
  failed: { text: '\u{f0159}  ', tone: 'error' },
  stopped: { text: '\u{f0377}  ', tone: 'faint' },
};
export const moving = (look: Look): Part => ({ text: `${String.fromCodePoint(0xf0a9e + look.frame)}  `, tone: 'warning' });
export const mark = (task: Task, look: Look): Part => (task.state === 'running' ? moving(look) : MARKS[task.state]);
export const running = (tasks: ReadonlyArray<Task>) => tasks.filter((task) => task.state === 'running');
export const ended = (tasks: ReadonlyArray<Task>) => tasks.filter((task) => task.state !== 'running').toSorted((a, b) => a.ago - b.ago);

export type Node = { readonly task: Task; readonly depth: number; readonly below: number };
// The running tasks, oldest first, each followed by the tasks that it started.
export function tree(tasks: ReadonlyArray<Task>, look: Look): ReadonlyArray<Node> {
  const all = running(tasks).toSorted((a, b) => b.ran - a.ran);
  if (look.nest === 'flat, newest last') return all.map((task) => ({ task, depth: 0, below: 0 }));
  const kids = (id: string) => all.filter((task) => task.parent === id);
  const total = (id: string): number => kids(id).reduce((sum, task) => sum + 1 + total(task.id), 0);
  const walk = (own: ReadonlyArray<Task>, depth: number): ReadonlyArray<Node> => own.flatMap((task) => [
    { task, depth, below: look.nest === 'only a count' ? total(task.id) : 0 },
    ...(look.nest === 'only a count' ? [] : walk(kids(task.id), depth + 1)),
  ]);
  return walk(all.filter((task) => !all.some((other) => other.id === task.parent)), 0);
}
export const lead = (node: Node, look: Look): ReadonlyArray<Part> => (node.depth === 0 ? [] : [{ text: look.nest.startsWith('└') ? `${'  '.repeat(node.depth - 1)}└ ` : '  '.repeat(node.depth), tone: 'faint' }]);
export const extra = (node: Node): string => (node.below ? `+${node.below}  ` : '');

export function folded({ tasks, look }: Input): ReadonlyArray<Part> {
  const live = running(tasks);
  const own = (state: State) => tasks.filter((task) => task.state === state).length;
  const term = (part: Part, count: number): ReadonlyArray<Part> => (count ? [{ ...part, text: `${part.text}${count}` }] : []);
  const kinds = (kind: Task['kind'], icon: string) => term({ text: `${icon}  `, tone: 'muted' }, live.filter((task) => task.kind === kind).length);
  const parts = look.fold === 'subagents, shells'
    ? [...(live.length ? [{ ...moving(look), text: moving(look).text.trimEnd() }] : []), ...kinds('subagent', ROBOT), ...kinds('shell', TERMINAL), ...term(MARKS.failed, own('failed'))]
    : [...term(moving(look), live.length), ...term(MARKS.failed, own('failed')), ...(look.fold === 'running, failed, done' ? term(MARKS.done, own('done')) : [])];
  const wide = parts.map((part, index) => ({ ...part, text: `${index ? '  ' : ''}${part.text}` }));
  // The title takes 18 columns. When the wide form has no room, each gap gets 1 column shorter.
  return size(wide) <= WIDTH - 19 ? wide : wide.map((part) => ({ ...part, text: part.text.replaceAll('  ', ' ') }));
}
export const ROBOT = '\u{f06a9}';
export const TERMINAL = '\u{f018d}';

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
// A row that opens something: the name takes the accent color under the pointer (#87).
export function Item(props: { readonly theme: any; readonly lead: ReadonlyArray<Part>; readonly name: string; readonly right: ReadonlyArray<Part>; readonly run: () => void; readonly tone?: Tone; readonly width?: number; readonly children?: JSX.Element }): JSX.Element {
  const [over, setOver] = createSignal(false);
  const room = () => (props.width ?? BODY) - size(props.lead) - (size(props.right) ? size(props.right) + 1 : 0);
  return (
    <box width="100%" onMouseDown={click(props.run)} onMouseOver={() => setOver(true)} onMouseOut={() => setOver(false)}>
      <Row theme={props.theme} left={[...props.lead, { text: cut(props.name, room()), tone: over() ? 'accent' : (props.tone ?? 'base') }]} right={props.right} />
      {props.children}
    </box>
  );
}
export const Below = (props: { readonly theme: any; readonly text: string; readonly full?: boolean; readonly tone?: Tone; readonly pad?: number }): JSX.Element => (
  <box paddingLeft={props.pad ?? 3} width="100%">
    <text wrapMode={props.full ? 'word' : 'none'} fg={color(props.theme, props.tone ?? 'muted')}>{props.full ? props.text : cut(props.text, BODY - (props.pad ?? 3))}</text>
  </box>
);
export const More = (props: { readonly theme: any; readonly open: boolean; readonly toggle: () => void }): JSX.Element => (
  <box width="100%" onMouseDown={click(props.toggle)}>
    <Row theme={props.theme} left={[]} right={[{ text: props.open ? '↑ less' : '↓ more', tone: 'muted' }]} />
  </box>
);
// The first rows of a list, and the "more" row.
export function Capped(props: { readonly theme: any; readonly ids: ReadonlyArray<string>; readonly cap: number; readonly children: (id: string) => JSX.Element }): JSX.Element {
  const [all, setAll] = createSignal(false);
  return (
    <>
      <For each={all() ? props.ids : props.ids.slice(0, props.cap)}>{(id) => props.children(id)}</For>
      <Show when={props.ids.length > props.cap}><More theme={props.theme} open={all()} toggle={() => setAll(!all())} /></Show>
    </>
  );
}
// The folded group of the ended subagents (#87). All variants use it.
export function Ended(props: Body): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const own = () => ended(props.tasks).filter((task) => props.look.keep !== 'the last 10 minutes' || task.ago < 600);
  const failed = () => own().filter((task) => task.state === 'failed').length;
  const right = (task: Task): ReadonlyArray<Part> => {
    if (task.state === 'failed' && props.look.reason === 'in place of the type') return [{ text: cut(task.reason ?? 'failed', 16), tone: 'error' }];
    return [{ text: `${props.look.detail === 'time' ? '' : `${cut(task.agent, 10)} · `}${time(task.ran)}`, tone: 'muted' }];
  };
  return (
    <Show when={own().length > 0}>
      <Show when={running(props.tasks).length > 0}><text> </text></Show>
      <box width="100%" onMouseDown={click(() => setOpen(!open()))}>
        <Row theme={props.theme} left={[{ text: `${own().length} ended`, tone: 'muted' }, { text: failed() ? ` · ${failed()} failed` : '', tone: 'error' }]} right={[{ text: open() ? '−' : '+', tone: 'muted' }]} />
      </box>
      <Show when={open()}>
        <Capped theme={props.theme} ids={own().map((task) => task.id)} cap={props.look.keep === 'full session, all' ? 999 : CAP}>
          {(id) => (
            <Show when={own().find((task) => task.id === id)}>
              {(task) => (
                <Item theme={props.theme} lead={[mark(task(), props.look)]} name={task().name} tone="muted" right={right(task())} run={() => props.go(task())}>
                  <Show when={task().reason && props.look.reason.endsWith('below')}><Below theme={props.theme} text={task().reason!} full={props.look.reason === 'full text below'} tone="error" /></Show>
                </Item>
              )}
            </Show>
          )}
        </Capped>
      </Show>
    </Show>
  );
}
