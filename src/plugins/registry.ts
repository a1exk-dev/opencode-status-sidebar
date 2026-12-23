import type { Internal } from '../external/contract.ts';
import type { SessionData } from '../session-data.ts';
import type { OwnSettings, OwnValues } from '../settings/setting.ts';
import type { SettingsReader } from '../settings/settings.ts';
import type { WorkControls } from '../work-controls.ts';
import { agentsPlugin } from './agents/agents.tsx';
import { contextPlugin } from './context/context.tsx';
import { mcpPlugin } from './mcp/mcp.tsx';
import type { PublicInput, SidebarPlugin, SidebarPluginContent } from './plugin.ts';
import { skillsPlugin } from './skills/skills.tsx';
import { speedPlugin } from './speed/speed.tsx';
import { todoPlugin } from './todo/todo.tsx';

// What a Built-in Sidebar plugin can use. Each of them names only the members that it needs.
export type BuiltinInput = PublicInput & {
  // The data of the current session.
  readonly session: SessionData;
  readonly controls: WorkControls;
};

// A Sidebar plugin with own settings of any type. `own` gives the functions of its settings. Only an External Sidebar plugin needs
// `internal`, because a Built-in one sees the Solid contexts of the Sidebar.
export type RegisteredSidebarPlugin = {
  readonly id: string;
  readonly title: string;
  readonly settings?: OwnSettings;
  readonly create: (
    input: BuiltinInput,
    own: SettingsReader<RegisteredSidebarPlugin>['own'],
    internal: Internal,
  ) => SidebarPluginContent;
};

const builtin = <Values extends OwnValues>(
  plugin: SidebarPlugin<Values, BuiltinInput>,
): RegisteredSidebarPlugin => ({
  id: plugin.id,
  title: plugin.title,
  settings: plugin.settings,
  create: (input, own) => plugin.create({ ...input, settings: own(plugin) }),
});

// The Built-in Sidebar plugins in the default sequence.
export const builtinPlugins: ReadonlyArray<RegisteredSidebarPlugin> = [
  builtin(contextPlugin),
  builtin(speedPlugin),
  builtin(todoPlugin),
  builtin(skillsPlugin),
  builtin(mcpPlugin),
  builtin(agentsPlugin),
];
