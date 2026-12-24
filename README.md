# OpenCode Status Sidebar

This Plugin replaces the sidebar of the opencode 2 TUI with foldable Sidebar plugins for the context window, the todo list, the subagents, and more. It comes with 6 Built-in Sidebar plugins, and you can add your own.

<p>
  <a href="docs/images/sidebar.png"><img src="docs/images/sidebar.png" width="49%" alt="The Sidebar at the right of an opencode session"></a>
  <a href="docs/images/settings.png"><img src="docs/images/settings.png" width="49%" alt="The settings view with the list of the Sidebar plugins"></a>
</p>

## Features

A Sidebar plugin is one widget in the Sidebar. You can fold it, move it, or turn it off.

### Built-in Sidebar plugins

These Sidebar plugins come with the Plugin:

- **`Context`** shows how full the context window is, and what fills it.
- **`Speed`** shows the time to the first token and the tokens per second, with a chart of the last turns.
- **`Todo`** shows the progress of the todo list of the agent, and the item in progress.
- **`Skills`** shows the skills that the session and its subagents used, and the source of each skill.
- **`MCP`** shows the state of the MCP servers, and the calls of each server and tool.
- **`Agents & shells`** shows the running subagents, the background shells, and the ended subagents.

### Your own Sidebar plugins

You can extend the Sidebar with External Sidebar plugins. These are Sidebar plugins that you or other authors write. They show in the Sidebar and in the settings view together with the Built-in Sidebar plugins.

- **To write one,** read the [author guide](docs/authors/external-sidebar-plugins.md). It has an example and the shared parts for the same look.
- **To add one from a different author,** read [External Sidebar plugins](docs/users/installation.md#external-sidebar-plugins) in the installation page.

## Requirements

- opencode 2.5.1 or newer
- A [Nerd Font](https://www.nerdfonts.com/) in the terminal, for [the icons](docs/users/installation.md#icons-without-a-nerd-font)

## Install

1. Run this command:

   ```sh
   opencode plugin add @a1exk-dev/opencode-status-sidebar
   ```

   As an alternative, add the Plugin to `plugins` in `~/.config/opencode/opencode.json`:

   ```json
   { "plugins": ["@a1exk-dev/opencode-status-sidebar"] }
   ```

2. Start opencode. The Sidebar shows in each session.

For a remote server, also do the steps in [Remote server](docs/users/installation.md#remote-server).

## Settings

Type `/status-sidebar` in the prompt to open the settings view. It changes the Sidebar while opencode runs, with no edit of a file. You can also click the gear at the bottom of the Sidebar to open it. The [settings page](docs/users/settings.md) gives the keys and all options for `cli.json`.

## Docs

For users:

- [Installation](docs/users/installation.md): the remote server, the External Sidebar plugins, and how to turn off the Plugin
- [Settings](docs/users/settings.md): the settings view and all options
- [Sidebar plugins](docs/users/sidebar-plugins.md): the meaning of each mark, count, and state in the Sidebar

For authors:

- [Author guide](docs/authors/external-sidebar-plugins.md): how to write an External Sidebar plugin

For contributors:

- [Development](docs/contributors/development.md): the setup, the scripts, and the code
- [Releasing](docs/contributors/releasing.md): the steps of a release, and the recovery after a failed job
- [Reporting bugs](docs/contributors/bug-reporting.md): how to report a bug or propose a feature

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) tells you how to send a change.

## License

[MIT](LICENSE)
