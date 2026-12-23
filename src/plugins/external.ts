// PROTOTYPE. Reads the External Sidebar plugins from the registry.
import { createSignal, onCleanup } from 'solid-js';
import type { Entry } from '../sdk/registry.ts';
import { CONTRACT_VERSION, registry, trace } from '../sdk/registry.ts';
import type { RegisteredSidebarPlugin } from './registry.ts';

const ID = /^(?!opencode\.)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

function problem({ version, plugin }: Entry): string | undefined {
  if (version > CONTRACT_VERSION)
    return `"${plugin.id}" needs a newer opencode-status-sidebar. Update opencode-status-sidebar.`;
  if (!ID.test(plugin.id)) return `"${plugin.id}" has an incorrect "id".`;
  if (typeof plugin.create !== 'function') return `"${plugin.id}" has an incorrect "create".`;
  return undefined;
}

export function externalPlugins(warn: (message: string) => void): () => ReadonlyArray<RegisteredSidebarPlugin> {
  const all = registry();
  const known = new Map<Entry, RegisteredSidebarPlugin>();
  const warned = new Set<string>();
  const once = (message: string): void => {
    if (!warned.has(message)) { warned.add(message); warn(message); }
  };
  const read = (): ReadonlyArray<RegisteredSidebarPlugin> => {
    const good = all.entries.filter((entry) => {
      const message = problem(entry);
      if (message !== undefined) once(message);
      return message === undefined;
    });
    // The newest of 2 equal ids wins.
    const newest = good.filter((entry, index) => {
      const later = good.slice(index + 1).some(({ plugin }) => plugin.id === entry.plugin.id);
      if (later) once(`2 Sidebar plugins have the id "${entry.plugin.id}". The newest one shows.`);
      return !later;
    });
    return newest.map((entry) => {
      const { plugin } = entry;
      const old = known.get(entry);
      if (old) return old;
      const settings = plugin.settings ?? {};
      const made: RegisteredSidebarPlugin = {
        id: plugin.id,
        title: plugin.title,
        settings,
        create: (input, own, internal) =>
          plugin.create({
            sessionID: input.sessionID,
            settings: own({ id: plugin.id, settings }),
            internal,
          }),
      };
      known.set(entry, made);
      return made;
    });
  };
  const [plugins, setPlugins] = createSignal(read());
  const update = (): void => { setPlugins(read()); };
  all.running = true;
  // The user has this Plugin. A later end of this Plugin must not give the toast.
  all.checked = true;
  trace(`host start entries=${all.entries.length}`);
  all.listeners.add(update);
  onCleanup(() => {
    trace('host stop');
    all.listeners.delete(update);
    all.running = false;
  });
  return plugins;
}
