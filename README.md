# OpenCode Status Sidebar

A sidebar of foldable Sidebar plugins for the opencode 2 TUI. A Sidebar plugin is one widget in the sidebar, for example the todo list.

## Status

The plugin is not released yet. The [milestones](https://github.com/a1exk-dev/opencode-status-sidebar/milestones) show the planned work.

## Requirements

- opencode 2.5.1 or newer
- A [Nerd Font](https://www.nerdfonts.com/) in the terminal. Without a Nerd Font, the icons of the Header and the state marks of the Sidebar plugins look incorrect.

## Install

1. Add the Plugin to `plugins` in `~/.config/opencode/opencode.json`:

   ```json
   { "plugins": ["@a1exk-dev/opencode-status-sidebar"] }
   ```

2. Start opencode. The Plugin replaces the opencode sidebar items and the opencode `<directory>:<branch>` row with its own sidebar and its versions footer.

This entry loads the 2 parts of the Plugin: the TUI part, which draws the Sidebar, and the server part. The server part tells the TUI part if the `todowrite` tool is on. opencode loads the server part only from `opencode.json`. With the Plugin only in `cli.json`, the full Sidebar works, but `Todo` cannot tell you that the tool is off.

### Options

To give options, also add the Plugin to `plugins` in `~/.config/opencode/cli.json`, in the object form. Keep the entry in `opencode.json`. opencode does not give the options in `opencode.json` to the TUI part. With the same package name in the 2 files, opencode loads the TUI part one time, with the options in `cli.json`.

| Option        | Values                            | What it does                                                                                                                                                                                                                                                     |
| ------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sidebar`     | `true` (default), `false`         | Draws the Header, the Sidebar plugins, and the versions footer in the sidebar. The Header shows the path of the session folder and its git state. `false` removes the three and gives the opencode sidebar back. With `false`, the Plugin ignores `sidebarMode`. |
| `sidebarMode` | `"replace"` (default), `"append"` | `"replace"` hides the opencode sidebar items and the opencode directory row. `"append"` keeps them together with the Header, the Sidebar plugins, and the versions footer. The Header is the same with the two values.                                           |

`"replace"` also hides the sidebar rows of other Plugins. To keep these rows, use `"append"`.

This example for `cli.json` keeps the opencode sidebar items and the opencode directory row:

```json
{
  "plugins": [
    { "package": "@a1exk-dev/opencode-status-sidebar", "options": { "sidebarMode": "append" } }
  ]
}
```

### Sidebar plugins

A left click on the title row of a Sidebar plugin folds or expands it.

| Sidebar plugin | What it shows                                                                                                                                                                                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Context`      | The tokens in the context window after the last reply, the limit of the model, and the percentage. A bar and 3 rows show the tokens from the cache, the new input, and the last reply.                                                                                            |
| `Speed`        | The speed of the last turn. TTFT is the time to the first token. PP is the speed at which the model reads the prompt, and TG is the speed at which it writes, in tokens per second. A chart shows TG of the last turns. When folded, the title row shows TG.                      |
| `Todo`         | The todo list of the agent. A strip has 1 part for each item, and the complete name of the item in progress is below it. A click opens the full list. The title row shows the completed items and the total. When folded, the title row shows a mark and a count for each status. |

The title row of `Context` can also show these states:

| Title row            | What it means                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `compacted`          | opencode compacted the session. The next reply gives the new values.                                                                        |
| `~124k / 200k  ~62%` | An interruption or an error stopped a later reply, so the values are from an older reply. The next complete reply gives the correct values. |

`Speed` shows `–` for a value that is not there, for example before the first reply or after an interrupted reply. While a turn runs, TG is an estimate with `~`, for example `~45 t/s`. The estimate comes from the streamed text and changes 2 times each second. When the turn ends, the final value replaces the estimate.

When 2 or more turns have a TG, `Speed` also shows a chart with 1 bar for each turn, for a maximum of 30 turns. The last turn is at the right end of the bars, in the accent color. The highest and the lowest TG of these turns are at the right edge. The lowest TG has the lowest bar, so that a small change shows. While a turn runs, the last bar moves with the estimate:

```text
     █▄   ▁   ▆                    62
   ▅▁██  ▆█ ▃▇█ ▂
  ▆████▁▇██▃█████                  39
```

After a resume, opencode holds only the newest 20 messages of the session. The Plugin thus asks opencode for the newest 200 messages, and `Speed` adds the older turns to the chart when they arrive. In a session with more messages, the chart can have fewer than 30 turns.

opencode drops the messages of a session that you did not open for some time. When you come back, opencode again holds only the newest 20 messages. The Plugin keeps the messages that it loaded before. When messages are absent after them, the Plugin loads the newest messages in pages of 200 until no message is absent. When a request fails, the Plugin keeps the messages that it has and shows no message.

While a revert is active, `Context` and `Speed` show the values from before the reverted messages. `Todo` shows the list from before these messages.

#### Turn on the todo list

`Todo` shows the list that the agent writes with the `todowrite` tool of opencode. The tool is off by default. To turn it on, set `experimental.todo` to `true` in `~/.config/opencode/opencode.json`:

```json
{ "experimental": { "todo": true } }
```

While the tool is off and the session has no list, `Todo` shows `todowrite is off`. The text changes when you change `experimental.todo`, with no restart of opencode. A list from before you turned off the tool stays on the screen. While a revert hides the list of the session, `Todo` shows `no tasks yet`.

`Todo` shows `no tasks yet` until the agent writes a list, and after the agent clears the list. The total does not count cancelled items. When no item is in progress, `Todo` shows the first pending item. The mark of the item in progress moves only while opencode works in the session.

`↓ more` at the bottom of `Todo` tells that the full list is closed. A left click on the strip, on a name, or on `↓ more` opens the full list. The next left click closes it. The full list shows 1 row for each item in the sequence of the agent, and strikes through the cancelled items. The end of a long name gets shorter, with `…`. The full list starts closed after a restart, after you fold `Todo`, and after you change the session tab. A new list of the agent does not close it.

After a resume, `Todo` finds the list also when it is in an older message. When the newest 200 messages have no list, the Plugin loads the next 200 messages, and so on, up to the start of the session. `Todo` shows `no tasks yet` until the list arrives. When a request fails, the search stops with no message, and `Todo` continues to show `no tasks yet`.

### Turn off the Plugin

The id of the Plugin is `a1exk-dev.opencode-status-sidebar`. The `/plugins` dialog shows this id. To turn off the full Plugin, add the `-a1exk-dev.opencode-status-sidebar` entry after the package entry in `opencode.json`. When `cli.json` also has the package, add the entry there too:

```json
{ "plugins": ["@a1exk-dev/opencode-status-sidebar", "-a1exk-dev.opencode-status-sidebar"] }
```

## License

[MIT](LICENSE)
