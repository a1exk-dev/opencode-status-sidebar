# opencode-status-sidebar

An opencode 2 plugin that adds a sidebar of foldable **Sections** and a **Status line** to the opencode TUI.

## Language

**Section**:
One foldable part of the sidebar, for example the todo list or the context window. A built-in Section ships with this plugin, and a third-party Section ships inside a separate opencode plugin.
_Avoid_: Sidebar plugin, widget, panel

**Status line**:
The footer row below the prompt. opencode draws the left side, the counts, the goal, the usage, and the cost. This Plugin adds only the speed stats at the right end.
_Avoid_: Prompt footer, hint bar

**Plugin**:
An opencode plugin, for example this one or a plugin that ships a third-party **Section**. The word never names a **Section**.
_Avoid_: Mod

**Theme**:
A named set of colors for the parts that this **Plugin** draws. The `inherit` Theme takes each color from the current opencode theme.
_Avoid_: Palette, skin
