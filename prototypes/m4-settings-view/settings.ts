// PROTOTYPE, wipe me. The settings live in memory. `CLI` simulates the options of `cli.json`.
import { createSignal } from 'solid-js';

export type Value = string | number | boolean;
export type Setting = { key: string; label: string; values: Value[]; default: Value; help: string };

const onOff = [true, false];
const rowLimit = (id: string): Setting => ({
  key: `${id}.rowLimit`, label: 'Row limit', values: [...Array.from({ length: 20 }, (_, i) => i + 1), 'all'], default: 4,
  help: 'Items that a closed long list shows before ↓ more.',
});
const TITLES: Record<string, string> = {
  context: 'Context', speed: 'Speed', todo: 'Todo', skills: 'Skills', mcp: 'MCP', agents: 'Agents & shells',
};
export const IDS = Object.keys(TITLES);
export const titleOf = (id: string): string => TITLES[id] ?? id;

export const SIDEBAR: Setting = { key: 'sidebar', label: 'Sidebar', values: onOff, default: true, help: 'Shows the Sidebar of this Plugin.' };
export const MODE: Setting = {
  key: 'sidebarMode', label: 'Sidebar mode', values: ['replace', 'append'], default: 'replace',
  help: 'append keeps the sidebar items of opencode.',
};
export const enabledOf = (id: string): Setting => ({
  key: `${id}.enabled`, label: 'Show', values: onOff, default: true, help: `Shows ${titleOf(id)} in the Sidebar.`,
});
export const startOf = (id: string): Setting => ({
  key: `${id}.startState`, label: 'Start state', values: ['last', 'folded', 'expanded'], default: 'last',
  help: 'last keeps the last fold state after a restart.',
});
export const ownOf = (id: string): Setting[] => {
  if (id === 'skills' || id === 'mcp') return [rowLimit(id)];
  if (id === 'agents') {
    return [rowLimit(id), { key: 'agents.toasts', label: 'Toasts', values: onOff, default: true, help: 'Shows a toast when a subagent or a shell starts or ends.' }];
  }
  return [];
};

const CLI: Record<string, Value> = { 'todo.startState': 'folded' };
const [saved, setSaved] = createSignal<Record<string, Value>>({});
const [savedOrder, setSavedOrder] = createSignal<string[]>();
const [clicks, setClicks] = createSignal<Record<string, boolean>>({});

export const baseOf = (s: Setting): Value => CLI[s.key] ?? s.default;
export const valueOf = (s: Setting): Value => saved()[s.key] ?? baseOf(s);
export const isChanged = (s: Setting): boolean => s.key in saved();
export const textOf = (v: Value): string => (v === true ? 'on' : v === false ? 'off' : String(v));
export const resetText = (s: Setting): string => `reset: ${textOf(baseOf(s))} (${s.key in CLI ? 'cli.json' : 'default'})`;
export const reset = (s: Setting): void => {
  const { [s.key]: _, ...rest } = saved();
  setSaved(rest);
  if (s.key.endsWith('.startState')) clearClicks(s.key.split('.')[0]!);
};
export const step = (s: Setting, by = 1): void => {
  const at = s.values.indexOf(valueOf(s));
  const next = s.values[(at + by + s.values.length) % s.values.length]!;
  if (next === baseOf(s)) return reset(s);
  setSaved({ ...saved(), [s.key]: next });
  if (s.key.endsWith('.startState')) clearClicks(s.key.split('.')[0]!);
};

export const order = (): string[] => savedOrder() ?? IDS;
export const isOrderChanged = (): boolean => savedOrder() !== undefined;
export const resetOrder = (): void => void setSavedOrder(undefined);
export const move = (id: string, by: number): void => {
  const from = order().indexOf(id);
  const to = Math.min(Math.max(from + by, 0), IDS.length - 1);
  if (to === from) return;
  const next = order().filter((held) => held !== id);
  next.splice(to, 0, id);
  setSavedOrder(next.join() === IDS.join() ? undefined : next);
};
export const changedCount = (): number => Object.keys(saved()).length + (isOrderChanged() ? 1 : 0);
export const resetAll = (): void => {
  setSaved({});
  setClicks({});
  resetOrder();
};

// What src/ reads in this prototype.
const clearClicks = (id: string): void => {
  const { [id]: _, ...rest } = clicks();
  setClicks(rest);
};
export const shown = <P extends { id: string }>(plugins: readonly P[]): P[] =>
  order().flatMap((id) => plugins.filter((p) => p.id === id && valueOf(enabledOf(id)) === true));
export const foldedNow = (id: string, last: boolean): boolean => {
  const start = valueOf(startOf(id));
  return start === 'last' ? last : (clicks()[id] ?? start === 'folded');
};
// Returns true when the prototype keeps the click, so that the real store does not save it.
export const keepClick = (id: string, folded: boolean): boolean => {
  if (valueOf(startOf(id)) === 'last') return false;
  setClicks({ ...clicks(), [id]: folded });
  return true;
};
export const limitOf = (id: string | undefined): number => {
  const own = id === undefined ? undefined : ownOf(id).find((s) => s.label === 'Row limit');
  const value = own === undefined ? 4 : valueOf(own);
  return value === 'all' ? Infinity : Number(value);
};
