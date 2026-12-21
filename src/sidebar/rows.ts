import type { SidebarPlugin } from '../plugins/plugin.ts';

// The stored fold state of each Sidebar plugin id.
export type Folded = Readonly<Record<string, boolean>>;

export function isFolded(plugin: SidebarPlugin, folded: Folded): boolean {
  return folded[plugin.id] ?? plugin.defaultFolded ?? false;
}

export type PluginRow = {
  readonly plugin: SidebarPlugin;
  readonly folded: boolean;
  // A rule above the title row, between this Sidebar plugin and the Sidebar plugin before it.
  readonly ruleAbove: boolean;
};

// The Sidebar plugins in registry order, each with its fold state and the rule above its title row.
export function pluginRows(
  plugins: ReadonlyArray<SidebarPlugin>,
  folded: Folded,
): Array<PluginRow> {
  return plugins.map((plugin, index) => {
    const previous = plugins[index - 1];
    return {
      plugin,
      folded: isFolded(plugin, folded),
      ruleAbove: previous !== undefined,
    };
  });
}
