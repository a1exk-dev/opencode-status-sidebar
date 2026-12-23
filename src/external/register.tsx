import type { Plugin } from '@opencode/plugin/tui';
import { PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { getOwner, onCleanup, runWithOwner, untrack } from 'solid-js';
import { PartsProvider } from '../parts/context.ts';
import { TitleRoomProvider } from '../parts/title-room.ts';
import type { SidebarPlugin, SidebarPluginContent } from '../plugins/plugin.ts';
import type { NoValues, OwnValues } from '../settings/setting.ts';
import { startAbsentCheck } from './absent-check.ts';
import type { EntryInput, Internal } from './contract.ts';
import { CONTRACT_VERSION } from './contract.ts';
import type { Entry } from './registry.ts';
import { changeEntries, registry } from './registry.ts';

// Draws the result of `draw` inside the providers of this copy.
function drawInside(
  context: Plugin.Context,
  { parts, titleRoom }: Internal,
  draw: () => JSX.Element,
): JSX.Element {
  return (
    <PluginContextProvider value={context}>
      <PartsProvider value={parts}>
        <TitleRoomProvider value={titleRoom}>{draw()}</TitleRoomProvider>
      </PartsProvider>
    </PluginContextProvider>
  );
}

type Inside = (draw: () => JSX.Element) => JSX.Element;
type Result = { readonly content: SidebarPluginContent } | { readonly error: unknown };

// Calls `create` inside the providers. Solid gives an error in a provider to the error boundary and continues, so the error leaves
// the providers as a value.
function createInside(inside: Inside, create: () => SidebarPluginContent): SidebarPluginContent {
  const results: Array<Result> = [];
  inside(() => {
    try {
      // The providers call this function again when a value that it reads changes. `create` must run only 1 time.
      results.push({ content: untrack(create) });
    } catch (error) {
      results.push({ error });
    }
    return undefined;
  });
  const [result] = results;
  if (result === undefined) {
    throw new Error('The providers did not call create.');
  }
  if ('error' in result) {
    throw result.error;
  }
  return result.content;
}

// Gives the `create` of the entry for the `create` of the author.
const entryCreate =
  <Values extends OwnValues>(context: Plugin.Context, plugin: SidebarPlugin<Values>) =>
  ({ sessionID, settings, internal }: EntryInput<Values>): SidebarPluginContent => {
    const inside: Inside = (draw): JSX.Element => drawInside(context, internal, draw);
    const content = createInside(inside, () => plugin.create({ sessionID, settings }));
    return {
      render: (): JSX.Element => inside((): JSX.Element => content.render()),
      count: (): JSX.Element => inside((): JSX.Element => content.count?.()),
      summary: (): JSX.Element => inside((): JSX.Element => content.summary?.()),
    };
  };

// Calls `end` when opencode ends the Plugin of the author, also at a hot reload and after a failed `setup`. The Plugin Context
// has no member for this, so a keymap layer with no commands gives the end.
function onPluginEnd(keymap: Pick<Plugin.Context['keymap'], 'layer'>, end: () => void): void {
  // With no owner, the layer ends with the Plugin. In an owner of the author, `layer` can throw, because it reads a Solid context
  // of opencode.
  runWithOwner(null, () => {
    keymap.layer(() => {
      // opencode first calls this function 1 time with no owner, to validate the commands.
      if (getOwner() !== null) {
        onCleanup(end);
      }
      return { commands: [] };
    });
  });
}

// The types do not stop an incorrect value of an author who writes JavaScript.
const hasCreate = (plugin: { readonly create?: unknown } | null | undefined): boolean =>
  typeof plugin?.create === 'function';

// Adds an External Sidebar plugin to the Sidebar. It stays until the Plugin of the author ends, or until a call of the returned
// function. The function does not throw for an incorrect External Sidebar plugin, because this Plugin shows a toast for it.
export function registerSidebarPlugin<Values extends OwnValues = NoValues>(
  context: Plugin.Context,
  plugin: SidebarPlugin<Values>,
): () => void {
  const entry: Entry = {
    version: CONTRACT_VERSION,
    // The check of the entry finds an incorrect `create`, so the entry keeps it.
    plugin: hasCreate(plugin) ? { ...plugin, create: entryCreate(context, plugin) } : plugin,
  };
  const stopCheck = startAbsentCheck(context.ui.toast);
  const remove = (): void => {
    stopCheck();
    if (registry().entries.includes(entry)) {
      changeEntries((entries) => entries.filter((item) => item !== entry));
    }
  };
  changeEntries((entries) => [...entries, entry]);
  onPluginEnd(context.keymap, remove);
  return remove;
}
