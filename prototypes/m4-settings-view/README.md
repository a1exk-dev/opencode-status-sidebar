# PROTOTYPE: the settings view

Throwaway code. It helps to answer [How does the settings view look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/161).

The real Sidebar runs in the real opencode TUI. The dialog has 4 layouts, and each change applies to the Sidebar at once. The settings live in memory. The value `folded` of `Todo` simulates a value from `cli.json`.

```sh
sh run.sh     # starts with layout A
sh run.sh D   # starts with layout D
```

To open the dialog, press `ctrl+x k`, type `/status-sidebar`, or click the gear at the bottom right. `run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Key | Layout |
| --- | --- |
| `1` | A: levels, as the `/ctui` menu of `claude-tui` |
| `2` | B: 1 flat list with each setting |
| `3` | C: 2 panes, with the Sidebar plugins at the left and the settings at the right |
| `4` | D: a table with 1 row for each Sidebar plugin and 1 column for each setting |
| `0` | Changes the position: center, or the top at 1/4 of the screen |

`MCP` has 7 servers that fail, so a change of its row limit shows at once. `Toasts` changes only its value in the dialog.

## Result

The Operator selected layout A on 2026-12-23, in the vertical center. Each change applies at once. The issue holds the full decision.
