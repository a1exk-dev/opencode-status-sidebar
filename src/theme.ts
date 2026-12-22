import type { RGBA } from '@opentui/core';

type FeedbackColor = { readonly base: RGBA };

// The theme colors that the Sidebar and its shared parts use. The opencode theme has these members.
export type SidebarTheme = {
  readonly text: {
    readonly base: RGBA;
    readonly muted: RGBA;
    readonly faint: RGBA;
    readonly feedback: {
      readonly success: FeedbackColor;
      readonly warning: FeedbackColor;
      readonly error: FeedbackColor;
    };
  };
  readonly hue: { readonly accent: { readonly 500: RGBA } };
  readonly border: { readonly base: RGBA };
};
