import { createSignal, onCleanup } from 'solid-js';
import type { RegisteredSidebarPlugin } from '../plugins/registry.ts';
import { checkEntry } from './check-entry.ts';
import type { EntryPlugin } from './contract.ts';
import type { Entry } from './registry.ts';
import { registry } from './registry.ts';

const registered = ({ id, title, settings, create }: EntryPlugin): RegisteredSidebarPlugin => ({
  id,
  title,
  settings,
  // The other fields of the input stay inside this Plugin.
  create: ({ sessionID }, own, internal) =>
    create({ sessionID, settings: own({ id, settings }), internal }),
});

// Gives the External Sidebar plugins of the registry in the sequence of their arrival. The function notifies a Solid reader, and it
// gives the same object for the same entry. `warn` gets 1 warning for each entry that is incorrect or that hides an older one.
// Call it in a Solid owner. The registry shows that this Plugin runs until that owner ends.
export function createExternalPlugins(
  warn: (message: string) => void,
): () => ReadonlyArray<RegisteredSidebarPlugin> {
  const all = registry();
  // The result of the check of each entry. It is undefined for an incorrect one.
  const checked = new WeakMap<Entry, RegisteredSidebarPlugin | undefined>();
  const check = (entry: Entry): void => {
    const result = checkEntry(entry);
    if ('warning' in result) {
      checked.set(entry, undefined);
      warn(result.warning);
    } else {
      checked.set(entry, registered(result.plugin));
    }
  };
  const read = (): ReadonlyArray<RegisteredSidebarPlugin> => {
    const arrived = all.entries.filter((entry) => !checked.has(entry));
    arrived.forEach(check);
    const added = new Set(arrived.map((entry) => checked.get(entry)));
    const plugins = all.entries.flatMap((entry) => checked.get(entry) ?? []);
    return plugins.filter((plugin) => {
      const same = plugins.filter(({ id }) => id === plugin.id);
      if (same.at(-1) !== plugin) {
        return false;
      }
      if (same.length > 1 && added.has(plugin)) {
        warn(`${same.length} Sidebar plugins have the id "${plugin.id}". The newest one shows.`);
      }
      return true;
    });
  };
  const [plugins, setPlugins] = createSignal(read());
  const update = (): void => {
    setPlugins(read());
  };
  all.running = true;
  // It stays true after the end of this Plugin. The user then knows why the External Sidebar plugins do not draw.
  all.checked = true;
  all.listeners.add(update);
  onCleanup(() => {
    all.running = false;
    all.listeners.delete(update);
  });
  return plugins;
}
