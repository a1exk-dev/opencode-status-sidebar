// PROTOTYPE. The registry on `globalThis`. The outer form must never change.
import { appendFileSync } from 'node:fs';
import type { OwnSettings, SidebarPluginContent, WireInput } from './types.ts';

export const CONTRACT_VERSION = 1;
const KEY = Symbol.for('a1exk-dev.opencode-status-sidebar');

export type Entry = {
  readonly version: number;
  readonly plugin: {
    readonly id: string;
    readonly title: string;
    readonly settings?: OwnSettings;
    readonly create: (input: WireInput) => SidebarPluginContent;
  };
};
export type Registry = {
  entries: ReadonlyArray<Entry>;
  // The decisions do not name this field. Without it, the Sidebar cannot know about a late entry.
  readonly listeners: Set<() => void>;
  // This Plugin sets it while it runs.
  running: boolean;
  // The check for this Plugin ran, with a toast or without one.
  checked: boolean;
};

export function registry(): Registry {
  const global = globalThis as unknown as Record<symbol, Registry | undefined>;
  return (global[KEY] ??= { entries: [], listeners: new Set(), running: false, checked: false });
}
export function setEntries(entries: ReadonlyArray<Entry>): void {
  const all = registry();
  all.entries = entries;
  for (const listener of [...all.listeners]) listener();
}
export function trace(text: string): void {
  const file = process.env['PROTO_LOG'];
  if (file) appendFileSync(file, `${Date.now()} ${text}\n`);
}
