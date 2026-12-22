import type { SessionData } from '../session-data.ts';
import { contextPlugin } from './context/context.tsx';
import type { SidebarPlugin } from './plugin.ts';

// The Built-in Sidebar plugins in the order that the Sidebar draws them. They read the data of the current session.
export const builtinPlugins = (session: SessionData): ReadonlyArray<SidebarPlugin> => [
  contextPlugin(session),
];
