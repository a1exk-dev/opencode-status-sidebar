import type { OwnValues } from '../settings/setting.ts';
import { agentsPlugin } from './agents/agents.tsx';
import { contextPlugin } from './context/context.tsx';
import type { BuiltinInput, ListedSidebarPlugin } from './listed-plugin.ts';
import { mcpPlugin } from './mcp/mcp.tsx';
import type { SidebarPlugin } from './plugin.ts';
import { skillsPlugin } from './skills/skills.tsx';
import { speedPlugin } from './speed/speed.tsx';
import { todoPlugin } from './todo/todo.tsx';

const builtin = <Values extends OwnValues>(
  plugin: SidebarPlugin<Values, BuiltinInput>,
): ListedSidebarPlugin => ({
  id: plugin.id,
  title: plugin.title,
  settings: plugin.settings,
  create: (input, own) => plugin.create({ ...input, settings: own(plugin) }),
});

// The Built-in Sidebar plugins in the default sequence.
export const builtinPlugins: ReadonlyArray<ListedSidebarPlugin> = [
  builtin(contextPlugin),
  builtin(speedPlugin),
  builtin(todoPlugin),
  builtin(skillsPlugin),
  builtin(mcpPlugin),
  builtin(agentsPlugin),
];
