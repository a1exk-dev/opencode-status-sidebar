import type { SessionData } from '../session-data.ts';
import type { WorkControls } from '../work-controls.ts';
import { agentsPlugin } from './agents/agents.tsx';
import { contextPlugin } from './context/context.tsx';
import { mcpPlugin } from './mcp/mcp.tsx';
import type { SidebarPlugin } from './plugin.ts';
import { skillsPlugin } from './skills/skills.tsx';
import { speedPlugin } from './speed/speed.tsx';
import { todoPlugin } from './todo/todo.tsx';

// The Built-in Sidebar plugins in the order that the Sidebar draws them. They read the data of the current session.
export const builtinPlugins = (
  session: SessionData,
  controls: WorkControls,
): ReadonlyArray<SidebarPlugin> => [
  contextPlugin(session),
  speedPlugin(session),
  todoPlugin(session),
  skillsPlugin(session),
  mcpPlugin(session),
  agentsPlugin(session, controls),
];
