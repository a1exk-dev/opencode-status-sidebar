import type { Internal } from '../external/contract.ts';
import type { SessionData } from '../session-data.ts';
import type { OwnSettings } from '../settings/setting.ts';
import type { SettingsReader } from '../settings/settings.ts';
import type { WorkControls } from '../work-controls.ts';
import type { PublicInput, SidebarPluginContent } from './plugin.ts';

// What a Built-in Sidebar plugin can use. Each of them names only the members that it needs.
export type BuiltinInput = PublicInput & {
  // The data of the current session.
  readonly session: SessionData;
  readonly controls: WorkControls;
};

// A Built-in or External Sidebar plugin in the list of the Sidebar, with own settings of any type. `own` gives the functions of
// its settings. Only an External Sidebar plugin needs `internal`, because a Built-in one sees the Solid contexts of the Sidebar.
export type ListedSidebarPlugin = {
  readonly id: string;
  readonly title: string;
  readonly settings?: OwnSettings;
  readonly create: (
    input: BuiltinInput,
    own: SettingsReader<ListedSidebarPlugin>['own'],
    internal: Internal,
  ) => SidebarPluginContent;
};
