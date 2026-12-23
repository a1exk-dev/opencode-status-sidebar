import type { JSX } from '@opentui/solid';
import type { NoValues, OwnReaders, OwnSettings, OwnValues } from '../settings/setting.ts';

// The content of a Sidebar plugin. The Sidebar calls each function inside the error boundary of the Sidebar plugin.
export type SidebarPluginContent = {
  readonly render: () => JSX.Element;
  // `count` and `summary` give a string or an element. The Sidebar draws a string in the muted color and an element with
  // its own colors.
  // The content at the right of the title row when the Sidebar plugin is expanded.
  readonly count?: () => JSX.Element;
  // The content at the right of the title row when the Sidebar plugin is folded.
  readonly summary?: () => JSX.Element;
};

// What `create` of each Sidebar plugin gets.
export type PublicInput = {
  // The id of the current session. It notifies a Solid reader.
  readonly sessionID: () => string;
};

// One foldable widget in the Sidebar: a Built-in Sidebar plugin or an External Sidebar plugin. `Values` gives the type of each
// own setting, for example `{ rowLimit: number }`. This file is public, so it must not import `settings/settings.ts`, which
// needs the types of the host.
export type SidebarPlugin<Values extends OwnValues = NoValues, Input = PublicInput> = {
  readonly id: string;
  readonly title: string;
  // The settings module adds the settings that all Sidebar plugins have, for example `enabled`.
  readonly settings?: OwnSettings<Values>;
  // The Sidebar calls it 1 time when it adds the Sidebar plugin, inside the error boundary. The Solid owner ends when the
  // Sidebar plugin goes away, and not at a fold. The Sidebar plugin asks for its session data here.
  readonly create: (
    input: Input & { readonly settings: OwnReaders<Values> },
  ) => SidebarPluginContent;
};
