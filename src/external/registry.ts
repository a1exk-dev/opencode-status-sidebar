// One External Sidebar plugin in the registry. The outer form never changes. The form of `plugin` belongs to the contract version,
// and nothing examined it.
export type Entry = {
  // The contract version of the code that made the entry.
  readonly version: number;
  readonly plugin: unknown;
};

// The place where this Plugin and the Plugins of authors meet. Each Plugin has its own copy of this code, possibly from a different
// version, so this form never changes.
export type Registry = {
  // In the sequence of their arrival. A change gives a new list.
  entries: ReadonlyArray<Entry>;
  // Each change of `entries` calls them.
  readonly listeners: Set<() => void>;
  // Tells if this Plugin runs.
  running: boolean;
  // Tells if the check for this Plugin is done. An author's Plugin does the check to warn about an absent Sidebar.
  checked: boolean;
};

// The key never changes.
const KEY = Symbol.for('a1exk-dev.opencode-status-sidebar');

const store: typeof globalThis & { [KEY]?: Registry } = globalThis;

// Gives the registry of the process. The first Plugin that needs it makes it.
export const registry = (): Registry =>
  (store[KEY] ??= { entries: [], listeners: new Set(), running: false, checked: false });

// Changes the entries and tells each listener. `change` gives a new list.
export function changeEntries(change: (entries: Registry['entries']) => Registry['entries']): void {
  const all = registry();
  all.entries = change(all.entries);
  for (const listener of all.listeners) {
    listener();
  }
}
