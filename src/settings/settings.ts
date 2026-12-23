import type { Host } from '../host.ts';
import type { RawOptions } from './options.ts';
import { groupWarnings, pluginOptions } from './options.ts';
import type { SequenceEditor } from './sequence.ts';
import { createSequence } from './sequence.ts';
import type { SettingCell, SettingEditor } from './setting-cell.ts';
import { createSettingCell } from './setting-cell.ts';
import type { Setting, SettingValue } from './setting.ts';
import type { SavedSettingsEditor } from './settings-store.ts';
import { createSettingsStore } from './settings-store.ts';
import type { SidebarMode, StartState } from './shared-settings.ts';
import { ENABLED, SIDEBAR, SIDEBAR_MODE, START_STATE } from './shared-settings.ts';

export type { SequenceEditor } from './sequence.ts';
export type { SettingEditor } from './setting-cell.ts';

// The values of the own settings of a Sidebar plugin, by the name of each setting.
export type OwnValues = Readonly<Record<string, SettingValue>>;

// The declaration of the own settings. The name of each setting is also its name in `cli.json`.
export type OwnSettings<Values extends OwnValues = OwnValues> = {
  readonly [Name in keyof Values]: Setting<Values[Name]>;
};

// A function for each own setting. It gives the current value and notifies a Solid reader.
export type OwnReaders<Values extends OwnValues> = {
  readonly [Name in keyof Values]: () => Values[Name];
};

// The part of a Sidebar plugin that needs no session.
type DeclaredPlugin<Values extends OwnValues = OwnValues> = {
  readonly id: string;
  readonly title: string;
  readonly settings: OwnSettings<Values>;
};

// The current values. Each function notifies a Solid reader.
export type SettingsReader<SidebarPlugin> = {
  readonly sidebar: () => boolean;
  readonly sidebarMode: () => SidebarMode;
  // The Sidebar plugins that are on, from the top to the bottom.
  readonly plugins: () => ReadonlyArray<SidebarPlugin>;
  // The start state of each Sidebar plugin id, also of those that are off.
  readonly startStates: ReadonlyMap<string, () => StartState>;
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
  // All Sidebar plugins in their sequence, also those that are off. A read notifies a Solid reader. Each item stays the same object
  // after a move.
  readonly plugins: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly enabled: SettingEditor;
    readonly startState: SettingEditor;
    readonly own: ReadonlyArray<SettingEditor>;
  }>;
};

export type Settings<SidebarPlugin> = {
  readonly read: SettingsReader<SidebarPlugin>;
  readonly edit: SettingsEditor;
  // A warning for each incorrect option in `cli.json`.
  readonly warnings: ReadonlyArray<string>;
};

// `plugins` are the Sidebar plugins in the default sequence.
export function createSettings<SidebarPlugin extends DeclaredPlugin>({
  options,
  plugins,
  storage,
  toast,
}: {
  readonly options: RawOptions;
  readonly plugins: ReadonlyArray<SidebarPlugin>;
  readonly storage: Host['storage'];
  readonly toast: Host['ui']['toast'];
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
    readonly cells: ReadonlyArray<SettingCell<SettingValue>>;
    readonly readers: OwnReaders<Values>;
  } => {
    const cells: Array<SettingCell<SettingValue>> = [];
    const readers: { [Name in keyof Values]?: () => Values[Name] } = {};
    for (const name in settings) {
      const cell = pluginCell(id, name, settings[name]);
      cells.push(cell);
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
  const sequence = createSequence(
    plugins.map(({ id }) => id),
    { option: options['order'], store },
  );
  const rows = plugins.map((plugin) => {
    const enabled = pluginCell(plugin.id, 'enabled', ENABLED);
    const startState = pluginCell(plugin.id, 'startState', START_STATE);
    const own = ownCells(plugin).cells;
    return {
      plugin,
      enabled,
      startState,
      own,
      editors: {
        id: plugin.id,
        title: plugin.title,
        enabled: enabled.editor,
        startState: startState.editor,
        own: own.map(({ editor }) => editor),
      },
    };
  });
  const rowsInSequence = (): typeof rows =>
    sequence.read().flatMap((id) => rows.find(({ plugin }) => plugin.id === id) ?? []);
  const cells = [
    sidebar,
    sidebarMode,
    sequence,
    ...rows.flatMap(({ enabled, startState, own }) => [enabled, startState, ...own]),
  ];
  return {
    read: {
      sidebar: sidebar.read,
      sidebarMode: sidebarMode.read,
      plugins: () =>
        rowsInSequence()
          .filter(({ enabled }) => enabled.read())
          .map(({ plugin }) => plugin),
      startStates: new Map(rows.map(({ plugin, startState }) => [plugin.id, startState.read])),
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
    warnings: [
      ...groupWarnings(
        options,
        plugins.map(({ id }) => id),
      ),
      ...cells.flatMap(({ warning }) => warning ?? []),
    ],
  };
}
