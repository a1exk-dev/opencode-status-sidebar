// PROTOTYPE. The register function. The author's build copies it.
import type { Plugin } from '@opencode/plugin/tui';
import { PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { getOwner, onCleanup, runWithOwner } from 'solid-js';
import { PartsProvider } from '../parts/context.ts';
import { TitleRoomProvider } from '../parts/title-room.ts';
import type { Entry } from './registry.ts';
import { CONTRACT_VERSION, registry, setEntries, trace } from './registry.ts';
import type { ExternalSidebarPlugin, OwnReaders, OwnValues, WireInput } from './types.ts';

const CHECK_MS = 10_000;

export function registerSidebarPlugin<Values extends OwnValues>(
  context: Plugin.Context,
  plugin: ExternalSidebarPlugin<Values>,
): () => void {
  const create = ({ internal, settings, sessionID }: WireInput) => {
    const Inside = (props: { readonly children: JSX.Element }): JSX.Element => (
      <PluginContextProvider value={context}>
        <PartsProvider value={internal.parts}>
          <TitleRoomProvider value={internal.titleRoom}>{props.children}</TitleRoomProvider>
        </PartsProvider>
      </PluginContextProvider>
    );
    // `create` is not a component, so the providers run it as a child that draws nothing. Solid gives an error in a provider to
    // the error boundary and continues, so the error must leave the providers as a value.
    let result: { content: ReturnType<typeof plugin.create> } | { error: unknown } | undefined;
    const run = (): JSX.Element => {
      try {
        // The settings module makes a reader for each name of the declaration.
        const own = settings as unknown as OwnReaders<Values>;
        result = { content: plugin.create({ sessionID, settings: own }) };
      } catch (error) {
        result = { error };
      }
      return undefined;
    };
    <Inside>{run()}</Inside>;
    if (result === undefined) throw new Error('The providers did not run create.');
    if ('error' in result) throw result.error;
    const { content } = result;
    return {
      render: () => <Inside>{content.render()}</Inside>,
      ...(content.count && { count: () => <Inside>{content.count?.()}</Inside> }),
      ...(content.summary && { summary: () => <Inside>{content.summary?.()}</Inside> }),
    };
  };
  const entry: Entry = {
    version: CONTRACT_VERSION,
    plugin: { ...plugin, create } as unknown as Entry['plugin'],
  };
  const timer = setTimeout(() => {
    const all = registry();
    if (all.checked) return;
    all.checked = true;
    if (all.running) return;
    const titles = [...new Set(all.entries.map((item) => item.plugin.title))];
    const names = new Intl.ListFormat('en').format(titles);
    trace(`toast ${names}`);
    context.ui.toast.show({
      variant: 'warning',
      title: 'opencode-status-sidebar',
      message: `${names} ${titles.length === 1 ? 'needs' : 'need'} opencode-status-sidebar. Install it, or turn it on in /plugins.`,
    });
  }, CHECK_MS);
  const remove = (): void => {
    clearTimeout(timer);
    if (registry().entries.includes(entry)) {
      trace(`remove ${plugin.id}`);
      setEntries(registry().entries.filter((item) => item !== entry));
    }
  };
  trace(`register ${plugin.id} running=${registry().running}`);
  setEntries([...registry().entries, entry]);
  runWithOwner(null, () => {
    context.keymap.layer(() => {
      if (getOwner() !== null) onCleanup(remove);
      return { commands: [] };
    });
  });
  return remove;
}
