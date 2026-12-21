# opencode-status-sidebar

An opencode 2 plugin that replaces the opencode sidebar with its own **Sidebar** of foldable **Sidebar plugins**.

## Language

**Plugin**:
An npm package that opencode loads, for example this project. The word alone never names a **Sidebar plugin**.
_Avoid_: Mod

**Sidebar**:
The area at the side of the opencode session screen that this **Plugin** draws. It holds the **Sidebar plugins** and, below them, the versions footer. The Sidebar is not a **Sidebar plugin**.
_Avoid_: Panel

**Sidebar plugin**:
One foldable widget in the **Sidebar**, with a title row and a body, for example the todo list or the context window.
_Avoid_: Section, widget, panel

**Built-in Sidebar plugin**:
A **Sidebar plugin** that ships with this **Plugin**.
_Avoid_: Internal plugin, default plugin

**External Sidebar plugin**:
A **Sidebar plugin** that a user adds and that does not ship with this **Plugin**. The author can be the user or a different person.
_Avoid_: Third-party plugin, custom plugin

**Theme**:
A named set of colors for the parts that this **Plugin** draws. The `inherit` Theme takes each color from the current opencode theme.
_Avoid_: Palette, skin
