# OpenCode Status Sidebar

A sidebar of foldable Sidebar plugins for the opencode 2 TUI. A Sidebar plugin is one widget in the sidebar, for example the todo list.

## Status

The plugin is not released yet. The [milestones](https://github.com/a1exk-dev/opencode-status-sidebar/milestones) show the planned work.

## Requirements

- opencode 2.5.1 or newer
- A [Nerd Font](https://www.nerdfonts.com/) in the terminal. Without a Nerd Font, the icons of the Header and the source icons of `Skills` look incorrect. The icons of the subagents and of the shells also look incorrect. The gear that opens the settings view and the eye in the settings view also look incorrect. The state marks of the Sidebar plugins and of the MCP servers also look incorrect.

## Install

1. Add the Plugin to `plugins` in `~/.config/opencode/opencode.json`:

   ```json
   { "plugins": ["@a1exk-dev/opencode-status-sidebar"] }
   ```

2. Start opencode. The Plugin replaces the opencode sidebar items and the opencode `<directory>:<branch>` row with its own sidebar and its versions footer.

This entry loads the 2 parts of the Plugin: the TUI part, which draws the Sidebar, and the server part. The server part gives the TUI part 3 answers:

- If the `todowrite` tool is on. `Todo` uses this answer.
- The home, config, and cache folders of the opencode server. `Skills` and `MCP` use these folders to find the source of each skill and of each MCP server.
- The number of tools of each MCP server. `MCP` shows this tool count in the list of the servers that are not used.

opencode loads the server part only from `opencode.json`. With the Plugin only in `cli.json`, the full Sidebar works, with 3 limits:

- `Todo` cannot tell you that the tool is off.
- `Skills` and `MCP` use the folders of the TUI process. A source can be incorrect when the opencode server has different folders, for example on a remote machine or with a different `OPENCODE_CONFIG_DIR`.
- `MCP` does not show the tool count of a server.

### Remote server

When you connect the TUI to a remote server with `opencode --server <url>`, the entry in `opencode.json` of the server is not sufficient. The TUI does not install a Plugin that only the server lists, so opencode draws its own sidebar. Also add the Plugin to `plugins` in `~/.config/opencode/cli.json` on the machine of the TUI:

```json
{ "plugins": ["@a1exk-dev/opencode-status-sidebar"] }
```

Keep the entry in `opencode.json` of the server, because it loads the server part.

### Options

To give options, also add the Plugin to `plugins` in `~/.config/opencode/cli.json`, in the object form. Keep the entry in `opencode.json`. opencode does not give the options in `opencode.json` to the TUI part. With the same package name in the 2 files, opencode loads the TUI part one time, with the options in `cli.json`.

| Option        | Values                            | What it does                                                                                                                                                                                                                                                                                                                     |
| ------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sidebar`     | `true` (default), `false`         | Draws the Header, the Sidebar plugins, and the versions footer in the sidebar. The Header shows the path of the session folder and its git state. `false` removes the three and gives the opencode sidebar back. [The toasts](#the-toasts-of-the-subagents-and-shells) continue. With `false`, the Plugin ignores `sidebarMode`. |
| `sidebarMode` | `"replace"` (default), `"append"` | `"replace"` hides the opencode sidebar items and the opencode directory row. `"append"` keeps them together with the Header, the Sidebar plugins, and the versions footer. The Header is the same with the two values.                                                                                                           |
| `order`       | A list of Sidebar plugin ids      | Gives [the sequence of the Sidebar plugins](#the-sequence-of-the-sidebar-plugins).                                                                                                                                                                                                                                               |
| `settingsKey` | A key, or `false`                 | Changes [the key that opens the settings view](#the-key-of-the-settings-view). The default is `"<leader>k"`. `false` sets the key to off.                                                                                                                                                                                        |

`"replace"` also hides the rows that other Plugins add to the opencode sidebar. To keep these rows, use `"append"`. The Sidebar draws [External Sidebar plugins](#external-sidebar-plugins) with the two values.

#### The sequence of the Sidebar plugins

The option `order` is a list of Sidebar plugin ids, from the top to the bottom. The ids of the Built-in Sidebar plugins are `context`, `speed`, `todo`, `skills`, `mcp`, and `agents`. This is also the default sequence. The id `agents` is for `Agents & shells`.

- A Sidebar plugin that `order` does not name goes to the end.
- A Sidebar plugin that is off keeps its position.
- The Plugin ignores unknown and repeated ids.
- A saved sequence replaces the full `order`. The Plugin does not mix the 2 sequences.

#### Options of one Sidebar plugin

The option `plugins` has a group for each Sidebar plugin. The name of the group is [the id of the Sidebar plugin](#the-sequence-of-the-sidebar-plugins).

Each group can have these options:

- `enabled`: `true` (default) or `false`. `false` removes the title row and the body of the Sidebar plugin. The Plugin then also stops the requests that only this Sidebar plugin needs. With all Sidebar plugins off, the Sidebar shows only the Header and the versions footer.
- `startState`: `"last"` (default), `"folded"`, or `"expanded"`. It sets the fold state in which the Sidebar plugin starts.
  - With `"last"`, all sessions share one saved fold state, which stays after a restart of opencode. With no saved fold state, the Sidebar plugin is expanded.
  - With `"folded"` or `"expanded"`, the Sidebar plugin starts from this value in each main session. A click on the title row then applies to that main session and to its subagents. The Plugin keeps the click only until opencode stops. An edit of the options in `cli.json` starts the Plugin again and removes these clicks.
  - A change to `"folded"` or `"expanded"` applies at once in all sessions and removes the earlier clicks on that Sidebar plugin. A change back to `"last"` shows the saved fold state again.
- `rowLimit`: a whole number from 1 to 20, or `"all"`. The default is 4. Of the Built-in Sidebar plugins, only `skills`, `mcp`, and `agents` have this option. It sets the row limit: the number of items that a closed long list shows before `↓ more`. With `"all"`, the lists show each item and no `↓ more`.
- `toasts`: `true` (default) or `false`. Only the group `agents` has this option. `false` turns off [the toasts of the subagents and shells](#the-toasts-of-the-subagents-and-shells).

Each of these lists uses the row limit separately:

| Sidebar plugin    | Lists that use the row limit                                        |
| ----------------- | ------------------------------------------------------------------- |
| `Skills`          | The used skills                                                     |
| `MCP`             | The servers, and the tools of each open server                      |
| `Agents & shells` | The subagents, the shells, and the open list of the ended subagents |

The lists below `more available` and `not used` always show all items after a click.

#### Example of the options

This example for `cli.json` uses each option except `sidebar` and `settingsKey`:

```json
{
  "plugins": [
    {
      "package": "@a1exk-dev/opencode-status-sidebar",
      "options": {
        "sidebarMode": "append",
        "order": ["mcp", "todo"],
        "plugins": {
          "speed": { "enabled": false },
          "skills": { "rowLimit": "all" },
          "mcp": { "startState": "folded", "rowLimit": 8 },
          "agents": { "toasts": false }
        }
      }
    }
  ]
}
```

The example has these results:

- The opencode sidebar items and the opencode directory row stay.
- `MCP` is at the top, then `Todo`, then the other Sidebar plugins in the default sequence.
- `Speed` is off.
- `Skills` shows all used skills.
- `MCP` starts folded in each main session, and its row limit is 8.
- The subagents and shells show no toasts.

#### Which value wins

[The settings view](#settings-view) saves each change in a file of opencode. It never writes `cli.json`. For each setting, the Plugin uses the first correct value of this list:

1. The saved value
2. The value in `cli.json`
3. The default

The saved values apply to all projects. A change of a saved value applies at once, with no restart of opencode.

An incorrect option in `cli.json` gives a warning toast when the Plugin starts, also when a saved value wins. Each warning stays on the screen for a minimum of 2 seconds before the next toast of the Plugin. The Plugin ignores the names that it does not know.

### Settings view

The settings view is a dialog in which you change the settings while opencode runs. It shows [the settings on 3 levels](#the-levels-of-the-settings-view). Each change applies at once, and the Plugin saves it at once. You see the change in the Sidebar behind the dialog.

You can open the settings view in 4 ways:

- Type `/status-sidebar` in the prompt.
- Select `Status sidebar settings` in the command palette.
- Press `<leader>k`. With the default leader key of opencode, this is `ctrl+x` and then `k`.
- Click the gear at the right edge of the versions footer, at the bottom of the Sidebar.

The first 3 ways also work on the home screen and with `sidebar: false`. The gear shows only with the Sidebar. In the session of a subagent, only the key works, because opencode does not show the prompt, the command palette, and the Sidebar there.

#### The levels of the settings view

| Level              | What it shows                                                                                                                                                                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top                | `Sidebar plugins` with the number that is on, for example `5/6`. Then `Sequence`, which shows `default` or `changed`. Then `Sidebar` and `Sidebar mode`, which are the options `sidebar` and `sidebarMode`. The last row is [`Reset all`](#reset-the-settings). |
| `Plugins`          | The Sidebar plugins in their sequence. Each row has an eye and the start state. The eye has a line through it when the Sidebar plugin is off. The selected row also has `▲` and `▼`.                                                                            |
| One Sidebar plugin | `Start state`, then only the own settings of this Sidebar plugin. `Skills`, `MCP`, and `Agents & shells` have `Row limit`. `Agents & shells` also has `Toasts`.                                                                                                 |

`enter` on `Sidebar plugins` or on `Sequence` opens the level `Plugins`. `enter` on a Sidebar plugin opens the level of that Sidebar plugin. The title row shows the open levels, for example `Status sidebar settings › Plugins › MCP`. [Options of one Sidebar plugin](#options-of-one-sidebar-plugin) tells what each of these settings does.

#### Keys and mouse in the settings view

| Key              | What it does                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `↑` `↓`          | Selects a row. After the last row, the first row follows.                                                           |
| `enter`, `space` | Opens a level, or changes the selected setting to its next value.                                                   |
| `←` `→`          | Changes to the previous or next value. After the last value, the first value follows.                               |
| `x`              | Turns the selected Sidebar plugin on or off, in the level `Plugins`.                                                |
| `k` `j`          | Moves the selected Sidebar plugin up or down, in the level `Plugins`. It stays selected.                            |
| `r`              | Resets the selected setting. On `Sequence`, it resets the sequence. On a Sidebar plugin, it resets only on and off. |
| `esc`            | Goes 1 level back with the previous row selected. At the top level, it closes the settings view.                    |

The pointer selects a row. A click on a row does the same as `enter`. A click on `‹` or `›` gives the previous or next value. A click on the eye turns the Sidebar plugin on or off. A click on `▲` or `▼` moves the Sidebar plugin 1 step. The pointer then selects the row that is now below it. To move a Sidebar plugin more than 1 step, press `k` or `j`. A click on `esc` in the title row closes the settings view at each level. When the rows do not fit on the screen, the mouse wheel scrolls the list. The selection then stays on a visible row. The bottom of the settings view shows the keys of the current level.

#### Reset the settings

The mark `•` before a value shows a setting with a saved value. Select the setting to see the value that a reset gives, and its place. Then press `r` to reset only this setting:

```text
• changed, reset: append (cli.json)
```

The place is `cli.json` or `default`. A reset deletes the saved value and does not change `cli.json`.

In the level `Plugins`, a Sidebar plugin has the mark when 1 or more of its settings have a saved value. When its on and off has no saved value, the text tells that `enter` shows the changed settings.

`Reset all` at the top level shows the number of the saved settings, for example `3 changed`. This number also contains the settings of a newer version of the Plugin, which have no row.

1. Select `Reset all` and press `enter`. The row shows a question, for example `enter: reset 3, esc: cancel`.

CAUTION: Examine the number before you press `enter` for the second time. `Reset all` deletes all saved settings, and you cannot undo it.

2. Press `enter` again to delete the saved settings. To cancel, press `esc` or select a different row.

`Reset all` does not change `cli.json` or the saved fold state. With no saved setting, `enter` does nothing.

#### The key of the settings view

The same key closes an open settings view. When a different dialog is open, the key does nothing.

The option `settingsKey` in `cli.json` changes the key. The settings view does not show this option. A correct key starts with `<leader>`, or it has `ctrl`, `alt`, or `super`. For each other value, for example `k` or `shift+k`, the Plugin shows a warning toast and uses `<leader>k`. To set 2 or more keys, put a comma between them, for example `ctrl+g,<leader>j`. The value `false` sets the key to off. This example changes the key:

```json
{
  "plugins": [
    {
      "package": "@a1exk-dev/opencode-status-sidebar",
      "options": { "settingsKey": "ctrl+alt+s" }
    }
  ]
}
```

The Plugin does not examine if a different command uses the same key. When 2 commands have the same key, opencode decides which command runs. If a different command runs, select a different key with `settingsKey`.

### Sidebar plugins

A left click on the title row of a Sidebar plugin folds or expands it.

| Sidebar plugin    | What it shows                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Context`         | The tokens in the context window after the last reply, the limit of the model, and the percentage. A bar and 3 rows show the tokens from the cache, the new input, and the last reply.                                                                                                                                                           |
| `Speed`           | The speed of the last turn. TTFT is the time to the first token. PP is the speed at which the model reads the prompt, and TG is the speed at which it writes, in tokens per second. A chart shows TG of the last turns. When folded, the title row shows TG.                                                                                     |
| `Todo`            | The todo list of the agent. A strip has 1 part for each item, and the complete name of the item in progress is below it. A click opens the full list. The title row shows the completed items and the total. When folded, the title row shows a mark and a count for each status.                                                                |
| `Skills`          | The skills that the session and its subagents used, the newest first. An icon and the text at the right show the source of each skill. The title row shows the used skills and all skills, for example `8/24`.                                                                                                                                   |
| `MCP`             | The MCP servers that the session and its subagents used, and the servers with a problem. The mark at the left shows the state of each server. The last row opens the list of the servers that are not used. The title row shows the connected servers and all servers, for example `3/8`.                                                        |
| `Agents & shells` | The subagents that run now, with the name, the agent name, and the elapsed time of each one. A click opens the session of a subagent. The background shells are in a group below the subagents. The last row opens the list of the ended subagents. The title row shows the number of the running subagents and shells, for example `6 running`. |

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

After a resume, opencode holds only the newest 20 messages of the session. The Plugin thus loads the full history of each session that you open and of its subagents, one time. It does not load the history of a subagent that a Code Mode script started. A Code Mode script is a script that the agent runs with the `execute` tool of opencode. The Plugin loads pages of 200 messages, from the newest page to the start of the session. You do not wait for the pages, because the Sidebar changes when a page arrives. `Speed` adds the older turns to the chart, `Todo` finds the last list, `Skills` adds the older skills, and `MCP` adds the older calls. `Agents & shells` finds the subagents that a different subagent started. The Plugin keeps only the data that the Sidebar plugins show, not the results of the tools.

When a request fails, the Plugin loads no older page of that session and shows no toast. The Sidebar plugins then show the data that the Plugin knows.

opencode drops the messages of a session that you did not open for some time. When you come back, opencode again holds only the newest 20 messages. The Plugin keeps the messages that it loaded before and the messages that showed live. When messages are absent after the loaded messages, the Plugin loads the newest messages in pages of 200 until no message is absent. When this request fails, the Plugin sends it again only after opencode drops the messages again. The known turns, todo list, skills, and MCP calls stay on the screen. A skill whose load was in progress shows again only after a good request. An MCP call that was in progress also counts again only after a good request.

While a revert is active, `Context` and `Speed` show the values from before the reverted messages. `Todo` shows the list from before these messages, and `Skills` shows only the skills from before them. `MCP` counts only the calls from before them. `Agents & shells` shows only the ended subagents from before them. It shows each running subagent, also when the revert hides the message that started it. It also shows each background shell that runs.

#### Turn on the todo list

`Todo` shows the list that the agent writes with the `todowrite` tool of opencode. The tool is off by default. To turn it on, set `experimental.todo` to `true` in `~/.config/opencode/opencode.json`:

```json
{ "experimental": { "todo": true } }
```

While the tool is off and the session has no list, `Todo` shows `todowrite is off`. The text changes when you change `experimental.todo`, with no restart of opencode. A list from before you turned off the tool stays on the screen. While a revert hides the list of the session, `Todo` shows `no tasks yet`.

`Todo` shows `no tasks yet` until the agent writes a list, and after the agent clears the list. The total does not count cancelled items. When no item is in progress, `Todo` shows the first pending item. The mark of the item in progress moves only while opencode works in the session.

`↓ more` at the bottom of `Todo` tells that the full list is closed. A left click on the strip, on a name, or on `↓ more` opens the full list. The next left click closes it. The full list shows 1 row for each item in the sequence of the agent, and strikes through the cancelled items. The end of a long name gets shorter, with `…`. The full list starts closed after a restart, after you fold `Todo`, and after you change the session tab. A new list of the agent does not close it.

After a resume, `Todo` finds the list also when it is in an older message. `Todo` shows `no tasks yet` until the page with the list arrives. When a request fails before that, `Todo` continues to show `no tasks yet`.

#### The used skills

`Skills` shows 1 row for each skill that the agent loaded or that you attached to a prompt. A second use of a skill adds no row and does not move the row. `Skills` shows `no skills used yet` until the session uses a skill.

This table shows the sources:

| Icon | Text at the right      | Where the skill comes from                                                                                               |
| ---- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `󰀓`  | `user`                 | Your opencode config folder, `~/.claude/skills`, or `~/.agents/skills`                                                   |
| `󰉖`  | `project`              | `.opencode/skill`, `.opencode/skills`, `.claude/skills`, or `.agents/skills` in the session folder or in a parent folder |
| `󰆧`  | `built-in`             | opencode                                                                                                                 |
| `󱐥`  | The name of the server | An MCP server                                                                                                            |
| `󰢻`  | `config`               | A path in the `skills` setting of opencode, or a different folder                                                        |
| `󰖟`  | `url`                  | A URL in the `skills` setting of opencode                                                                                |
| `󱨧`  | No text                | The Plugin does not know the source                                                                                      |

When only a subagent used the skill, `@` and the agent name replace the text of the source. The icon still shows the source:

```text
  󰀓  code-review             @review
  󰉖  codebase-design         project
```

`Skills` also shows the skills of a subagent that a different subagent started. When 2 or more subagents used the skill, the row shows the name of the agent that used it first. The main agent can continue a subagent with a different agent. The name is then the agent of the newest call that started before the load. When your session also used the skill, the row shows the text of the source. A failed load does not change this text. While a revert hides the message that started a subagent, the skills of that subagent do not show.

The home, config, and cache folders are the folders of the opencode server. Until the server part gives them, `Skills` uses the folders of the TUI process.

While a skill loads, the row shows the mark of the work in progress. This mark moves only while opencode works in the session or in the subagent that loads the skill. A failed load shows `failed` in the error color. When a skill has more than 1 load, a load in progress shows first, then a good load, then a failed load.

The first 4 skills show, or the number that the [row limit](#options-of-one-sidebar-plugin) gives. With more skills, a left click on `↓ more` opens the full list, and a left click on `↑ less` closes it.

A left click on a skill shows its complete description below the name, and a second click hides it. Only 1 description is open at a time. A click on a skill with no description does nothing.

Below the used skills, a row shows the number of the other skills that opencode offers, for example `16 more available`. A left click on this row opens the list of these skills from A to Z, and the next left click closes it:

```text
  16 more available                −
  󰉖  api-docs                project
  󰀓  changelog                  user
```

When the session starts to use an available skill, the skill moves to the used skills, and the open list stays open. The row does not show until opencode gives its skill list, and when no other skill is there.

The 2 lists and the descriptions start closed after a restart, after you fold `Skills`, and after you change the session tab.

When folded, the title row shows the icon and the number of the used skills for each source:

```text
▶ Skills:      󰀓  2  󰉖  4  󰆧  1  󱐥  1
```

The loads in progress and the failed loads are first, each with its mark. Such a skill does not count in its source. All MCP servers have 1 count. In a narrow sidebar, the gaps get shorter. When the counts still do not fit, `󱨧` and the total replace the counts of the sources.

The expanded title row shows only the number of the used skills until opencode gives its skill list to the Plugin. A used skill that is not in the skill list counts in the 2 numbers.

After a resume, `Skills` first shows the skills in the messages that opencode holds. It adds the skills of the older messages when their pages arrive, also while you fold `Skills`. It loads the subagents one after the other. A row can then move down, because the position comes from the first use of the skill. A compaction removes no skill from the list.

#### The MCP servers

`MCP` shows 1 row for each server that has a call in the session, a problem, or a connection in progress:

```text
  󰀨  grafana               sign in  +
  󰅙  postgres               failed  +
  󰗡  github                     ×3  +
```

This table shows the states of a server:

| Icon | Text at the right                    | What it means                                                                                             |
| ---- | ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `󰗡`  | The count of calls, for example `×3` | The server is connected                                                                                   |
| `󰀨`  | `sign in`                            | The server waits for you to sign in                                                                       |
| `󰐾`  | `connecting`                         | The connection has no result yet                                                                          |
| `󰅙`  | `failed`                             | The connection failed or dropped                                                                          |
| `󰍷`  | `off`                                | The server is disabled. With no call in the session and its subagents, it is in the list below `not used` |

The count includes the calls in progress, the failed calls, and the interrupted calls. It also includes each call that a Code Mode script makes. The calls of the subagents of each level are also in the count.

After a resume, `MCP` first counts the calls in the messages that opencode holds. It adds the calls of the older messages and of the subagents when their pages arrive, also while you fold `MCP`. A compaction removes no call from the count. While a revert hides the message that started a subagent, the calls of that subagent do not count.

A left click on a server with `+` opens it, and the next left click folds it. You can open more than 1 server. A server with no `+` has no call and no error text. An open server shows its full error text, then 1 row for each tool that the session or a subagent called:

```text
  󰅙  postgres               failed  −
     Connection closed
  󰗡  playwright                 ×5  −
     browser_click       1 failed  ×2
     browser_navigate              ×3
```

When only subagents called a tool, `@` and the agent name show before the counts:

```text
     search_issues       @explore  ×2
     get_file_contents             ×1
```

When 2 or more subagents called the tool, the row shows the name of the agent that called it first. When your session also called the tool, the row shows no agent name, also when that call failed. While a call of the tool runs, the agent name does not show.

The tool with the newest call is first. While a call of a tool runs, the name of the tool has the warning color. The count of failed calls does not include the interrupted calls. The first 4 tools show, or the number that the [row limit](#options-of-one-sidebar-plugin) gives. A left click on `↓ more` opens the full list. After a change of the session tab, each server is folded.

While a call of a server runs, the mark of the work in progress replaces the icon of the state. This mark moves only while opencode works in the session or in the subagent that has the call.

The servers with a problem are first. The servers with a call in progress follow, then the other servers with a call. Each group goes from A to Z. The first 4 servers show, or the number that the [row limit](#options-of-one-sidebar-plugin) gives. With more servers, a left click on `↓ more` opens the full list, and a left click on `↑ less` closes it.

When folded, the title row shows the servers with a call in progress and the servers with a problem or a connection in progress. It also shows the count of all calls:

```text
▶ MCP:    󰪣  1  󰅙  1  󰀨  1  󰐾  1  ×22
```

The servers with a call in progress are first, with the mark of the work in progress. Such a server does not count in its state. The servers with `failed`, `sign in`, and `connecting` follow, each with the icon of the state. The count of all calls also includes the calls of the servers whose row shows a state and no count. An item with a count of 0 does not show. In a narrow sidebar, the gaps get shorter.

`MCP` shows `no calls yet` until a server has a row, and `no MCP servers` when your config has no server. When opencode does not give the server list, `MCP` shows `no calls yet`, and the title row shows no numbers.

The last row gives the number of the connected or disabled servers with no call in your session and its subagents. It does not show when each server has a row above it. A left click opens the list of these servers, from A to Z, and the next left click closes it:

```text
  3 not used                        −
  󰗡  linear        project · 23 tools
  󰍷  sentry                user · off
  󰍷  slack               config · off
```

The first text at the right is the source of the server. It tells which config file has the server:

| Text      | Where the config file is                                                                 |
| --------- | ---------------------------------------------------------------------------------------- |
| `user`    | In your opencode config folder                                                           |
| `project` | In the session folder or in a parent folder, or in the `.opencode` folder of one of them |
| `config`  | In a different folder                                                                    |
| No text   | The Plugin does not know the file, for example for a server from an environment variable |

When more than 1 config file has the server, the text is for the file that opencode uses last. The list starts closed after a restart, after you fold `MCP`, and after you change the session tab.

The second text is the tool count: how many tools a connected server gives the agent. Thus you find a server that adds many tools with no use. A disabled server shows `off` and no tool count. opencode adds the tools a short time after the connection, so a new server can show `0 tools` for approximately 1 second. Until the server part gives the tool count, and with the Plugin only in `cli.json`, only the source shows.

The Plugin reads the opencode config only for the server names and the file paths. It keeps no other value of the config, for example no secret in `environment` or `headers`.

When 2 server names differ only in special characters, for example `my docs` and `my.docs`, opencode gives their tools the same names. The calls then count for the first server.

#### The running subagents

`Agents & shells` shows 1 row for each subagent that runs. Below the subagents, it shows [the background shells](#the-background-shells). The number at the right of `subagents` also counts the rows that the closed list hides:

```text
▼ Agents & shells:          4 running

  󰚩  subagents                      4
  󰪟  Map the auth fl… explore  1m 24s
  └ 󰪟  Read the token c… explore  30s
    └ 󰪟  Find the tests  general  15s
  󰪟  Review the API of…  general  50s
```

The oldest subagent is first. `└` shows a subagent that the subagent above it started. When the subagent that started it does not run, the row has no `└`.

The time is the elapsed time of the current run. When a subagent runs again, the time starts again. The mark of a subagent also moves while your session is idle, because the subagent works. A long name and an agent name with more than 10 columns end with `…`.

The first 4 subagents show, or the number that the [row limit](#options-of-one-sidebar-plugin) gives. With more subagents, a left click on `↓ more` opens the full list, and a left click on `↑ less` closes it. The list starts closed after a restart, after you fold `Agents & shells`, and after you change the session tab.

A left click on a subagent opens its session. While the pointer is on the row, the name has the accent color. opencode draws no sidebar in the session of a subagent. To go back to the session that started the subagent, press `esc`. The key `up` also goes back, but only when the first row of the opencode picker is selected. Else, `up` selects the row above.

`Agents & shells` shows `nothing running` when no subagent and no background shell runs.

#### The background shells

`Agents & shells` shows 1 row for each background shell of your session and of its subagents. The group is below the subagents, and it does not show when no background shell runs:

```text
  󰆍  shells                         2
  󰪟  bun test --watch          5m 12s
  󰪟  bun run typecheck  @explore  18s
```

The oldest shell is first. The row shows the command and the elapsed time. `@` and the agent name show that a subagent started the shell. A line break in a command shows as a space. The first 4 shells show, or the number that the [row limit](#options-of-one-sidebar-plugin) gives. The group has its own `↓ more` and `↑ less`.

| Shell                                            | Row |
| ------------------------------------------------ | --- |
| A shell that the agent started in the background | Yes |
| A foreground shell that moved to the background  | Yes |
| A foreground shell. The agent waits for its end  | No  |
| A `!command` that you run in the prompt          | No  |
| A shell that ended                               | No  |

A left click on a shell opens a dialog with its command, its state, and its live output. While the pointer is on the row, the command has the accent color:

```text
Shell output                                  Running  esc

bun test --watch

PASS test/rows.test.ts
PASS test/options.test.ts
```

The dialog reads the output each second. It stays open after the shell ends, so you can read the last lines and the state:

| State             | What it means                                                  |
| ----------------- | -------------------------------------------------------------- |
| `Running`         | The shell runs                                                 |
| `Exited · code 3` | The shell ended, with its exit code                            |
| `Exited`          | The shell ended with no exit code, for example after a signal  |
| `Timed out`       | opencode stopped the shell, because the shell ran for too long |
| `Killed`          | A user or an agent stopped the shell                           |

The dialog shows the last 64 KiB of the output. When the shell wrote more, the dialog shows `Earlier output omitted · showing recent output`. The output follows the newest line until you scroll up:

| Key                  | What it does                                 |
| -------------------- | -------------------------------------------- |
| `up`, `down`         | Scrolls 1 row. The mouse wheel also scrolls  |
| `pageup`, `pagedown` | Scrolls 1 page                               |
| `home`               | Goes to the oldest row                       |
| `end`                | Goes to the newest row, and follows it again |
| `esc`                | Closes the dialog                            |

The dialog only reads. It cannot stop the shell.

#### The ended subagents

When a subagent ends, it moves to the list of the ended subagents. The last row of `Agents & shells` gives the number of the ended subagents and the number of the failed ones. A left click on this row opens the list, and the next left click closes it:

```text
  5 ended · 1 failed                −
  󰄳  Compare the tw… general · 3m 11s
  󰅙  Check the Windows… explore · 34s
     Rate limit exceeded: retry afte…
  󰄳  Find the config l… explore · 48s
  󰍷  Rewrite the README general · 12s
                               ↓ more
```

This table shows the marks:

| Icon | How the last run of the subagent ended |
| ---- | -------------------------------------- |
| `󰄳`  | The subagent completed its work        |
| `󰅙`  | The subagent failed                    |
| `󰍷`  | You or opencode stopped the subagent   |

The newest end is first. The time is the length of the last run. When a subagent runs again, it goes back to the running subagents. The row does not show until a subagent ends, and the number of the failed subagents does not show when no subagent failed.

The reason of a failure shows below the name, in the error color. It has 1 row, and `…` shows that the text is longer. After a resume, the reason shows when the Plugin has loaded the messages of the subagent. The Plugin does not load the messages of a subagent that a Code Mode script started. The reason of such a subagent shows only while opencode holds its messages, or after the Plugin saw the reason.

The first 4 subagents show, or the number that the [row limit](#options-of-one-sidebar-plugin) gives. A reason does not count as a subagent. With more subagents, a left click on `↓ more` opens the full list. A left click on a subagent or on its reason opens its session. The list starts closed after a restart, after you fold `Agents & shells`, and after you change the session tab.

While a revert hides the message that started a subagent, the ended subagent does not show and does not count. When you cancel the revert, it shows again. After a new prompt completes the revert, it stays hidden. A subagent that a Code Mode script started always shows, because no message of the session starts it.

After a resume, the list first shows each ended subagent that opencode has. When the full history of the session is there, the subagents of removed messages go away. A subagent that a different subagent started can show later, because the Plugin first finds it in the messages.

#### The folded title row of `Agents & shells`

When you fold `Agents & shells`, the title row still shows the work and the failures:

```text
▶ Agents & shells:      󰪟 󰚩 4 󰆍 2 󰅙 1
```

This table shows the items in their sequence:

| Icon | What it means                                                                     |
| ---- | --------------------------------------------------------------------------------- |
| `󰪟`  | A subagent or a background shell runs. This mark moves and has no number          |
| `󰚩`  | The number of the running subagents, with those that a different subagent started |
| `󰆍`  | The number of the background shells, with the shells of the subagents             |
| `󰅙`  | The number of the failed subagents, as in the row of the ended subagents          |

An item with the number 0 does not show. When no work runs and no subagent failed, the right side is empty.

#### The toasts of the subagents and shells

The Plugin shows a toast when a subagent starts or finishes, and when a background shell starts, finishes, or fails:

| Title             | Message                  | When                                                                                              |
| ----------------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| `General started` | `Review the API`         | A subagent starts, or runs again. The title has the display name of its agent.                    |
| `General done`    | `Review the API · 42s`   | A subagent finishes. The time is that of its last run.                                            |
| `Shell started`   | `npm test`               | A background shell starts, or a foreground shell moves to the background.                         |
| `Shell done`      | `npm test · 12s`         | A background shell ends with the exit code 0, or with no exit code.                               |
| `Shell failed`    | `npm test · exit code 3` | A background shell ends with a different exit code. After a timeout, the message has `· timeout`. |

- The Plugin shows a maximum of 1 toast in 2 seconds, so that you can read each toast. It also waits 2 seconds after the opencode toast `Session failed`.
- The toasts that wait merge when they have the same event. For example, `4 subagents started` has the message `Review the tests, Find the callers, …`. Subagents and shells do not merge with each other.
- For a shell that moved to the background, the time in the toast is the time since the move. The row in the Sidebar shows the time since the start of the command.
- The failures show first, then the finishes, then the starts. When a subagent or a shell ends before its start toast shows, that start toast does not show.
- A name or a command in a toast has a maximum of 60 columns. A longer one ends with `…`.
- When you open a different session or a page with no session, the toasts that wait go away.
- opencode shows the failure of a subagent with its own toast `Session failed`, so the Plugin shows no toast for it.
- A subagent or a shell that you or the agent stops gives no toast.
- The toasts are only for the session on the screen, its subagents, and their shells. They also show in the session of a subagent and while opencode hides the sidebar.
- Only the option `toasts` of the group `agents` turns off these toasts. They also show with `Agents & shells` off and with `sidebar: false`. When you turn them off, the toasts that wait go away.
- The option `toasts` does not change the other toasts of the Plugin: the warnings for incorrect options and the errors for failed writes.

This example for `cli.json` turns off the toasts of the subagents and shells:

```json
{
  "plugins": [
    {
      "package": "@a1exk-dev/opencode-status-sidebar",
      "options": { "plugins": { "agents": { "toasts": false } } }
    }
  ]
}
```

### External Sidebar plugins

An External Sidebar plugin is a Sidebar plugin that a different Plugin adds to the Sidebar. It has the same title row, settings, and moves as a Built-in Sidebar plugin.

To write your own External Sidebar plugin, read the [author guide](docs/external-sidebar-plugins.md).

#### Add an External Sidebar plugin

1. [Install opencode-status-sidebar](#install).
2. Add the package of the External Sidebar plugin to `plugins` in `~/.config/opencode/cli.json`. This example adds the package `@acme/opencode-weather`:

   ```json
   { "plugins": ["@acme/opencode-weather"] }
   ```

3. Start opencode. The new External Sidebar plugin shows at the end of the Sidebar.

#### Options and sequence of an External Sidebar plugin

You can change the settings and the position in the [settings view](#settings-view). When you select an External Sidebar plugin there, the help text shows its id, for example `acme.weather`.

In `cli.json`, use this id in `order` and in `plugins` of the options of opencode-status-sidebar. The id is one key, also with its dots:

```json
{
  "plugins": [
    "@acme/opencode-weather",
    {
      "package": "@a1exk-dev/opencode-status-sidebar",
      "options": {
        "order": ["acme.weather", "context"],
        "plugins": {
          "acme.weather": { "startState": "folded", "rowLimit": 8 }
        }
      }
    }
  ]
}
```

- Each External Sidebar plugin has the options `enabled` and `startState` of [each Sidebar plugin](#options-of-one-sidebar-plugin). Its author can add more options, for example `rowLimit`.
- The settings, the position, and the fold state stay while the External Sidebar plugin is absent.
- Some Plugins also have their own options. Put these options into the entry of that Plugin, as its author tells you.

#### Turn off an External Sidebar plugin

- To hide only its rows, turn it off in the [settings view](#keys-and-mouse-in-the-settings-view), or set its option `enabled` to `false`. Its Plugin continues to run.
- To turn off its Plugin, use the `/plugins` dialog. As an alternative, add an entry with `-` and the id of the Plugin after the package entry in `cli.json`. The `/plugins` dialog shows this id:

  ```json
  { "plugins": ["@acme/opencode-weather", "-acme.weather-plugin"] }
  ```

- To remove its Plugin, delete the package entry from `cli.json`.

#### Stay on a major version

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

### Turn off the Plugin

The id of the Plugin is `a1exk-dev.opencode-status-sidebar`. The `/plugins` dialog shows this id. To turn off the full Plugin, add the `-a1exk-dev.opencode-status-sidebar` entry after the package entry in `opencode.json`. When `cli.json` also has the package, add the entry there too:

```json
{ "plugins": ["@a1exk-dev/opencode-status-sidebar", "-a1exk-dev.opencode-status-sidebar"] }
```

## License

[MIT](LICENSE)
