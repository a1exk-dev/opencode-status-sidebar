import type { JSX } from '@opentui/solid';

// One foldable widget in the Sidebar: a Built-in Sidebar plugin or an External Sidebar plugin.
export type SidebarPlugin = {
  readonly id: string;
  readonly title: string;
  readonly render: () => JSX.Element;
  // `count` and `summary` give a string or an element. The Sidebar draws a string in the muted color and an element with
  // its own colors.
  // The content at the right of the title row when the Sidebar plugin is expanded.
  readonly count?: () => JSX.Element;
  // The content at the right of the title row when the Sidebar plugin is folded.
  readonly summary?: () => JSX.Element;
  // The fold state when the store has no value for the Sidebar plugin. Not given means expanded.
  readonly defaultFolded?: boolean;
};
