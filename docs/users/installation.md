# Installation

[Back to the docs index](../../README.md#docs)

The README gives the [install steps](../../README.md#install). This page tells you about the special cases, the External Sidebar plugins, and how to turn off the Plugin.

## The 2 parts of the Plugin

The entry in `opencode.json` loads the 2 parts of the Plugin:

- The TUI part draws the Sidebar.
- The server part gives data of the opencode server to the TUI part.

opencode loads the server part only from `opencode.json`. With the Plugin only in `cli.json`, the Sidebar works with 3 limits:

- `Todo` cannot tell you that the `todowrite` tool is off.
- `Skills` and `MCP` use the opencode folders of the machine and the environment of the TUI. A source can thus be incorrect when the opencode server has different folders. Examples are a remote server and a different `OPENCODE_CONFIG_DIR`.
- `MCP` does not show how many tools a server has.

## Remote server

When you connect the TUI to a remote server with `opencode --server <url>`, the 2 machines need the Plugin. The TUI does not install a Plugin that only the server lists, so opencode then draws its own sidebar.

1. On the machine of the server, keep the Plugin in `opencode.json`. This entry loads the server part.
2. On the machine of the TUI, add the Plugin to `plugins` in `~/.config/opencode/cli.json`:

   ```json
   { "plugins": ["@a1exk-dev/opencode-status-sidebar"] }
   ```

## Icons without a Nerd Font

Without a [Nerd Font](https://www.nerdfonts.com/) in the terminal, these icons look incorrect:

- The icons of the Header
- The state marks in the Sidebar plugins, also those of the MCP servers
- The source icons of `Skills`
- The icons of the subagents and of the shells
- The gear that opens the settings view, and the eye in the settings view

## External Sidebar plugins

An External Sidebar plugin is a Sidebar plugin that a different Plugin adds to the Sidebar. It has the same title row and moves in the same way as a Built-in Sidebar plugin. [Settings](settings.md#options-and-sequence-of-an-external-sidebar-plugin) gives its options.

To write your own External Sidebar plugin, read the [author guide](../authors/external-sidebar-plugins.md).

### Add an External Sidebar plugin

1. [Install opencode-status-sidebar](../../README.md#install).
2. Add the package of the External Sidebar plugin to `plugins` in `~/.config/opencode/cli.json`. This example adds the package `@acme/opencode-weather`:

   ```json
   { "plugins": ["@acme/opencode-weather"] }
   ```

3. Start opencode. The new External Sidebar plugin shows at the end of the Sidebar.

### Turn off or remove an External Sidebar plugin

- To hide only its rows, turn it off in the [settings view](settings.md#keys-and-mouse), or set its option `enabled` to `false`. Its Plugin continues to run.
- To turn off its Plugin, use the `/plugins` dialog. As an alternative, add an entry with `-` and the id of the Plugin after the package entry in `cli.json`. The `/plugins` dialog shows this id:

  ```json
  { "plugins": ["@acme/opencode-weather", "-acme.weather-plugin"] }
  ```

- To remove its Plugin, delete the package entry from `cli.json`.

### Stay on a major version

A new major version of opencode-status-sidebar can end the support for old External Sidebar plugins. A toast then tells you that the External Sidebar plugin is too old. Until its author updates it, you can stay on major version 1. The old External Sidebar plugin then continues to draw.

Write the package name with `@1` in `~/.config/opencode/opencode.json`:

```json
{ "plugins": ["@a1exk-dev/opencode-status-sidebar@1"] }
```

When `~/.config/opencode/cli.json` also has the package, write the same name there. This example has options:

```json
{
  "plugins": [
    {
      "package": "@a1exk-dev/opencode-status-sidebar@1",
      "options": { "order": ["acme.weather"] }
    }
  ]
}
```

With `@1`, opencode installs each newer version 1 automatically, and never version 2.

## Turn off the Plugin

The id of the Plugin is `a1exk-dev.opencode-status-sidebar`. To get the opencode sidebar back, turn off this id below `TUI` in the `/plugins` dialog. The dialog turns off only the TUI part, and the server part continues to run.

To turn off the 2 parts, add an entry with `-` and this id after the package entry in `opencode.json`. When `cli.json` also has the package, add the entry there too:

```json
{ "plugins": ["@a1exk-dev/opencode-status-sidebar", "-a1exk-dev.opencode-status-sidebar"] }
```

To turn off only the Sidebar and keep the toasts, set [the option `sidebar`](settings.md#options-of-the-sidebar) to `false`.
