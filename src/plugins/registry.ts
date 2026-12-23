import type { SessionData } from '../session-data.ts';
import type { WorkControls } from '../work-controls.ts';
import { agentsPlugin } from './agents/agents.tsx';
import { contextPlugin } from './context/context.tsx';
import { mcpPlugin } from './mcp/mcp.tsx';
import type { SidebarPlugin } from './plugin.ts';
import { skillsPlugin } from './skills/skills.tsx';
import { speedPlugin } from './speed/speed.tsx';
import { todoPlugin } from './todo/todo.tsx';

// What a Built-in Sidebar plugin can use. Each of them names only the members that it needs.
export type BuiltinInput = {
  // The data of the current session.
  readonly session: SessionData;
  readonly controls: WorkControls;
};

export type BuiltinPlugin = SidebarPlugin<BuiltinInput>;

// The Built-in Sidebar plugins in the default sequence.
export const builtinPlugins: ReadonlyArray<BuiltinPlugin> = [
  contextPlugin,
  speedPlugin,
  todoPlugin,
  skillsPlugin,
  mcpPlugin,
  agentsPlugin,
];
