import { createRenderEffect, on } from 'solid-js';
import type { Host } from '../host.ts';
import type { RawOptions } from './options.ts';
import { pluginOptions, pluginsWarning, pluginWarning } from './options.ts';
import type { SequenceEditor } from './sequence.ts';
import { createSequence } from './sequence.ts';
import type { SettingCell, SettingEditor } from './setting-cell.ts';
import { createSettingCell } from './setting-cell.ts';
import type { OwnReaders, OwnSettings, OwnValues, Setting, SettingValue } from './setting.ts';
import type { SavedSettingsEditor } from './settings-store.ts';
import { createSettingsStore } from './settings-store.ts';
import type { SidebarMode, StartState } from './shared-settings.ts';
import { ENABLED, SIDEBAR, SIDEBAR_MODE, START_STATE } from './shared-settings.ts';

export type { SequenceEditor } from './sequence.ts';
export type { SettingEditor } from './setting-cell.ts';

// The part of a Sidebar plugin that needs no session.
type DeclaredPlugin<Values extends OwnValues = OwnValues> = {
  readonly id: string;
  readonly title: string;
  readonly settings?: OwnSettings<Values>;
};

// The current values. Each function notifies a Solid reader.
export type SettingsReader<SidebarPlugin> = {
  readonly sidebar: () => boolean;
  readonly sidebarMode: () => SidebarMode;
  // The Sidebar plugins that are on, from the top to the bottom.
  readonly plugins: () => ReadonlyArray<SidebarPlugin>;
  // The start state of each present Sidebar plugin id, also of those that are off.
  readonly startStates: () => ReadonlyMap<string, () => StartState>;
  readonly own: <Values extends OwnValues>(
    plugin: Pick<DeclaredPlugin<Values>, 'id' | 'settings'>,
  ) => OwnReaders<Values>;
};

// The only interface that changes a setting. It is for the settings view.
export type SettingsEditor = {
  readonly sidebar: SettingEditor;
  readonly sidebarMode: SettingEditor;
  readonly sequence: SequenceEditor;
  readonly all: SavedSettingsEditor;
  // All present Sidebar plugins in their sequence, also those that are off. A read notifies a Solid reader. Each item stays the
  // same object after a move, and while the list of Sidebar plugins gives the same object for it.
  readonly plugins: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly enabled: SettingEditor;
    readonly startState: SettingEditor;
    readonly own: ReadonlyArray<SettingEditor>;
  }>;
};

// One setting of a Sidebar plugin with its name in `cli.json`.
type PluginCell = SettingCell<SettingValue> & { readonly name: string };

// The values and the editors of all settings of one Sidebar plugin.
type PluginSettings<SidebarPlugin> = {
  readonly plugin: SidebarPlugin;
  readonly enabled: () => boolean;
  readonly startState: () => StartState;
  // The name is empty for the group of all its settings.
  readonly warnings: ReadonlyArray<Pick<PluginCell, 'name' | 'warning'>>;
  readonly editors: SettingsEditor['plugins'][number];
};

export type Settings<SidebarPlugin> = {
  readonly read: SettingsReader<SidebarPlugin>;
  readonly edit: SettingsEditor;
};

// Call it in a Solid owner, which ends the reaction to a new Sidebar plugin.
export function createSettings<SidebarPlugin extends DeclaredPlugin>({
  options,
  plugins,
  storage,
  toast,
  warn,
}: {
  readonly options: RawOptions;
  // The present Sidebar plugins in the default sequence. It notifies a Solid reader when one arrives or goes away. It gives the
  // same object for a Sidebar plugin that did not change.
  readonly plugins: () => ReadonlyArray<SidebarPlugin>;
  readonly storage: Host['storage'];
  readonly toast: Host['ui']['toast'];
  // Gets a warning for each incorrect option in `cli.json`. The warnings for a Sidebar plugin come when it arrives the first time.
  readonly warn: (message: string) => void;
}): Settings<SidebarPlugin> {
  const store = createSettingsStore(storage, toast);
  const pluginCell = <Value extends SettingValue>(
    id: string,
    name: string,
    setting: Setting<Value>,
  ): SettingCell<Value> =>
    createSettingCell(setting, {
      name: `plugins.${id}.${name}`,
      option: pluginOptions(options, id)[name],
      store,
    });
  const ownCells = <Values extends OwnValues>({
    id,
    settings,
  }: Pick<DeclaredPlugin<Values>, 'id' | 'settings'>): {
    readonly cells: ReadonlyArray<PluginCell>;
    readonly readers: OwnReaders<Values>;
  } => {
    const cells: Array<PluginCell> = [];
    const readers: { [Name in keyof Values]?: () => Values[Name] } = {};
    for (const name in settings) {
      const cell = pluginCell(id, name, settings[name]);
      cells.push({ ...cell, name });
      readers[name] = cell.read;
    }
    // The loop adds a function for each name of `settings`.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return { cells, readers: readers as OwnReaders<Values> };
  };
  const sidebar = createSettingCell(SIDEBAR, {
    name: 'sidebar',
    option: options['sidebar'],
    store,
  });
  const sidebarMode = createSettingCell(SIDEBAR_MODE, {
    name: 'sidebarMode',
    option: options['sidebarMode'],
    store,
  });
  const sequence = createSequence(() => plugins().map(({ id }) => id), {
    option: options['order'],
    store,
  });
  const createRow = (plugin: SidebarPlugin): PluginSettings<SidebarPlugin> => {
    const enabled = pluginCell(plugin.id, 'enabled', ENABLED);
    const startState = pluginCell(plugin.id, 'startState', START_STATE);
    const own = ownCells(plugin).cells;
    return {
      plugin,
      enabled: enabled.read,
      startState: startState.read,
      warnings: [
        { name: '', warning: pluginWarning(options, plugin.id) },
        { name: 'enabled', warning: enabled.warning },
        { name: 'startState', warning: startState.warning },
        ...own,
      ],
      editors: {
        id: plugin.id,
        title: plugin.title,
        enabled: enabled.editor,
        startState: startState.editor,
        own: own.map(({ editor }) => editor),
      },
    };
  };
  const rows = new WeakMap<SidebarPlugin, PluginSettings<SidebarPlugin>>();
  const rowOf = (plugin: SidebarPlugin): PluginSettings<SidebarPlugin> => {
    const row = rows.get(plugin) ?? createRow(plugin);
    rows.set(plugin, row);
    return row;
  };
  const rowsInSequence = (): ReadonlyArray<PluginSettings<SidebarPlugin>> => {
    const present = plugins();
    return sequence.read().flatMap((id) => {
      const plugin = present.find((item) => item.id === id);
      return plugin === undefined ? [] : [rowOf(plugin)];
    });
  };
  for (const warning of [
    pluginsWarning(options),
    sidebar.warning,
    sidebarMode.warning,
    sequence.warning,
  ]) {
    if (warning !== undefined) {
      warn(warning);
    }
  }
  // The id and the name of each setting with a warning. A Sidebar plugin that returns does not repeat a warning.
  const warned = new Set<string>();
  createRenderEffect(
    on(plugins, (present) => {
      for (const { plugin, warnings } of present.map(rowOf)) {
        for (const { name, warning } of warnings) {
          const key = `${plugin.id}/${name}`;
          if (warning !== undefined && !warned.has(key)) {
            warned.add(key);
            warn(warning);
          }
        }
      }
    }),
  );
  return {
    read: {
      sidebar: sidebar.read,
      sidebarMode: sidebarMode.read,
      plugins: () =>
        rowsInSequence()
          .filter(({ enabled }) => enabled())
          .map(({ plugin }) => plugin),
      startStates: () => new Map(plugins().map((plugin) => [plugin.id, rowOf(plugin).startState])),
      own: (plugin) => ownCells(plugin).readers,
    },
    edit: {
      sidebar: sidebar.editor,
      sidebarMode: sidebarMode.editor,
      sequence: sequence.editor,
      all: store.all,
      get plugins(): SettingsEditor['plugins'] {
        return rowsInSequence().map(({ editors }) => editors);
      },
    },
  };
}
