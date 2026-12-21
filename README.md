# OpenCode Status Sidebar

A sidebar of foldable Sections and a Status line for the opencode 2 TUI.

## Status

The plugin is not released yet. The [milestones](https://github.com/a1exk-dev/opencode-status-sidebar/milestones) show the planned work.

## Requirements

- opencode 2.5.1 or newer

## Install

1. Add the Plugin to `plugins` in `~/.config/opencode/cli.json`:

   ```json
   { "plugins": ["@a1exk-dev/opencode-status-sidebar"] }
   ```

2. Start opencode. The Plugin replaces the opencode sidebar Sections and the opencode `<directory>:<branch>` row with its own Sections and its versions footer.

### Options

To give options, write the Plugin entry in the object form.

| Option        | Values                            | What it does                                                                                                                                                                          |
| ------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sidebar`     | `true` (default), `false`         | Draws the Sections of the Plugin and the versions footer in the sidebar. `false` removes the two and gives the opencode sidebar back. With `false`, the Plugin ignores `sidebarMode`. |
| `sidebarMode` | `"replace"` (default), `"append"` | `"replace"` hides the opencode sidebar Sections and the opencode directory row. `"append"` keeps them together with the Sections and the versions footer of the Plugin.               |
| `statusLine`  | `true` (default), `false`         | Adds the speed stats TTFT, PP, and TG at the right end of the Status line below the prompt.                                                                                           |

`"replace"` also hides the sidebar rows of other Plugins. To keep these rows, use `"append"`.

This example keeps the opencode sidebar Sections and the opencode directory row:

```json
{
  "plugins": [
    { "package": "@a1exk-dev/opencode-status-sidebar", "options": { "sidebarMode": "append" } }
  ]
}
```

opencode draws the other items of the Status line, for example its spinner and its key hints `shift+tab agents` and `ctrl+p commands`. To give the speed stats more space, turn off the opencode key hints with the "Shortcut hints" setting. As an alternative, add this entry to `cli.json`:

```json
{ "prompt": { "hints": false } }
```

This example turns off the speed stats of the Plugin:

```json
{
  "plugins": [
    { "package": "@a1exk-dev/opencode-status-sidebar", "options": { "statusLine": false } }
  ]
}
```

### Turn off the Plugin

The id of the Plugin is `a1exk-dev.opencode-status-sidebar`. The `/plugins` dialog shows this id. To turn off the full Plugin, add the `-a1exk-dev.opencode-status-sidebar` entry after the package entry:

```json
{ "plugins": ["@a1exk-dev/opencode-status-sidebar", "-a1exk-dev.opencode-status-sidebar"] }
```

## License

[MIT](LICENSE)
