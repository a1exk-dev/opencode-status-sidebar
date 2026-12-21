# OpenCode TUI

A sidebar of foldable Sections and a Status line for the opencode 2 TUI.

## Status

The plugin is not released yet. The [milestones](https://github.com/a1exk-dev/opencode-tui/milestones) show the planned work.

## Requirements

- opencode 2.5.1 or newer

## Install

1. Add the Plugin and the `-opencode.sidebar.*` entry to `plugins` in `~/.config/opencode/cli.json`:

   ```json
   { "plugins": ["@a1exk-dev/opencode-tui", "-opencode.sidebar.*"] }
   ```

   The `-opencode.sidebar.*` entry removes the opencode sidebar Sections: `opencode.sidebar.context`, `.limit`, `.mcp`, `.todo`, and `.footer`. The entry keeps the Sections of other Plugins.

2. Start opencode. On the first run, the Plugin shows a toast with the `-opencode.sidebar.*` entry. The Plugin cannot read `cli.json`, so the toast also shows when you already added the entry.

### Options

To give options, write the Plugin entry in the object form. Each option is `true` or `false`, and the default is `true`.

| Option       | What it does                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------- |
| `sidebar`    | Draws the Sections of the Plugin and the versions footer in the sidebar. `false` removes the two. |
| `statusLine` | Draws the Status line below the prompt.                                                           |

This example turns off the Status line:

```json
{
  "plugins": [
    { "package": "@a1exk-dev/opencode-tui", "options": { "statusLine": false } },
    "-opencode.sidebar.*"
  ]
}
```

### Turn off the Plugin

The id of the Plugin is `a1exk-dev.opencode-tui`. The `/plugins` dialog shows this id. To turn off the full Plugin, add the `-a1exk-dev.opencode-tui` entry after the package entry:

```json
{ "plugins": ["@a1exk-dev/opencode-tui", "-opencode.sidebar.*", "-a1exk-dev.opencode-tui"] }
```

## License

[MIT](LICENSE)
