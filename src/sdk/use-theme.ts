import { useParts } from '../parts/context.ts';
import type { SidebarTheme } from '../theme.ts';

// The theme can change, so each member reads the current theme.
export function useTheme(): SidebarTheme {
  const parts = useParts();
  return {
    get text() { return parts.theme.text; },
    get hue() { return parts.theme.hue; },
    get border() { return parts.theme.border; },
  };
}
