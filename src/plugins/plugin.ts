import type { JSX } from '@opentui/solid';
import type { Internal } from '../sdk/types.ts';
import type { OwnReaders, OwnSettings, OwnValues } from '../settings/settings.ts';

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

// One foldable widget in the Sidebar: a Built-in Sidebar plugin or an External Sidebar plugin. A module can read `id` and
// `title` with no session.
export type SidebarPlugin<Input = Internal> = {
  // A new `token` with the same `id` is a new Sidebar plugin.
  readonly token?: unknown;
  readonly id: string;
  readonly title: string;
  // The Sidebar calls it 1 time when it adds the Sidebar plugin, inside the error boundary. The Solid owner ends when the
  // Sidebar plugin goes away, and not at a fold. The Sidebar plugin asks for its session data here.
  readonly create: (input: Input) => SidebarPluginContent;
};

// A Sidebar plugin with a declaration of its own settings. `Values` gives the type of each setting, for example
// `{ rowLimit: number }`. `create` gets a function for each of them. The settings module adds the settings that all Sidebar
// plugins have, for example `enabled`.
export type BuiltinSidebarPlugin<
  Input,
  Values extends OwnValues = Readonly<Record<never, never>>,
> = SidebarPlugin<Input & { readonly settings: OwnReaders<Values> }> & {
  readonly settings: OwnSettings<Values>;
};
