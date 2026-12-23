// The fixed outer form of the registry and of an entry. A Plugin with a different version of this code uses the same form, so this
// file repeats the form and does not import it.
type Entry = { readonly version: number; readonly plugin: unknown };
type Registry = {
  entries: ReadonlyArray<Entry>;
  readonly listeners: Set<() => void>;
  running: boolean;
  checked: boolean;
};

const KEY = Symbol.for('a1exk-dev.opencode-status-sidebar');

const store: typeof globalThis & { [KEY]?: Registry } = globalThis;

// Gives the registry. The first caller makes it, as the Plugins do.
export const registry = (): Registry =>
  (store[KEY] ??= { entries: [], listeners: new Set(), running: false, checked: false });

export const clearRegistry = (): void => {
  delete store[KEY];
};

const setEntries = (change: (entries: ReadonlyArray<Entry>) => ReadonlyArray<Entry>): void => {
  const all = registry();
  all.entries = change(all.entries);
  for (const listener of all.listeners) {
    listener();
  }
};

// Puts an entry into the registry, as the Plugin of an author does. The returned function removes the entry.
export function addEntry(plugin: unknown, version = 1): () => void {
  const entry: Entry = { version, plugin };
  setEntries((entries) => [...entries, entry]);
  return () => {
    setEntries((entries) => entries.filter((item) => item !== entry));
  };
}
