import type { JSX } from '@opentui/solid';

// One foldable widget in the Sidebar: a Built-in Sidebar plugin or an External Sidebar plugin.
export type SidebarPlugin = {
  readonly id: string;
  readonly title: string;
  readonly render: () => JSX.Element;
  // The text at the right of the title row when the Sidebar plugin is expanded.
  readonly count?: () => string;
  // The text at the right of the title row when the Sidebar plugin is folded.
  readonly summary?: () => string;
  // The fold state when the store has no value for the Sidebar plugin. Not given means expanded.
  readonly defaultFolded?: boolean;
};
