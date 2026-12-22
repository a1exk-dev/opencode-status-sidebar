import { createContext, useContext } from 'solid-js';
import type { SidebarTheme } from '../sidebar/theme.ts';
import type { MovingClock } from './clock.ts';

// What the Sidebar gives to the shared parts. A shared part does not read the Plugin Context.
export type Parts = {
  readonly theme: SidebarTheme;
  readonly clock: MovingClock;
};

const PartsContext = createContext<Parts>();

// The Sidebar puts all Sidebar plugins into this provider.
export const PartsProvider = PartsContext.Provider;

export function useParts(): Parts {
  const parts = useContext(PartsContext);
  if (parts === undefined) {
    throw new Error('A shared part must be inside the Sidebar.');
  }
  return parts;
}
