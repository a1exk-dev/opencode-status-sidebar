# Changelog

## Unreleased

### Changed

- Change the package to export `./dist/tui.js` and ship only `dist`, so that opencode draws the Plugin after an npm install ([#38](https://github.com/a1exk-dev/opencode-status-sidebar/pull/38)) (Aliaksandr Katkou)
- Change the peers `@opentui/core`, `@opentui/solid`, and `solid-js` to optional ([#38](https://github.com/a1exk-dev/opencode-status-sidebar/pull/38)) (Aliaksandr Katkou)
- Replace the opencode sidebar Sections and the opencode `<directory>:<branch>` row by default, so that a user needs no `-opencode.sidebar.*` entry in `cli.json` ([#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Change the Status line to add only TTFT, PP, and TG at the right end of the opencode footer row. opencode now draws its spinner, its key hints, the counts, the goal, the usage, and the cost again ([#68](https://github.com/a1exk-dev/opencode-status-sidebar/pull/68)) (Aliaksandr Katkou)
- Rename the project from opencode-tui to opencode-status-sidebar, with the package `@a1exk-dev/opencode-status-sidebar`, the Plugin id `a1exk-dev.opencode-status-sidebar`, and the label `status-sidebar` in the versions footer ([#69](https://github.com/a1exk-dev/opencode-status-sidebar/pull/69)) (Aliaksandr Katkou)
- Change the installation to an entry in `opencode.json`, because opencode loads the new server part only from that file. The options stay in `cli.json`. With the Plugin only in `cli.json`, the sidebar works without the text `todowrite is off` ([#123](https://github.com/a1exk-dev/opencode-status-sidebar/pull/123)) (Aliaksandr Katkou)

### Added

- Add the package identity `@a1exk-dev/opencode-status-sidebar`, the bun and Node toolchain, and the `check` and `fix` scripts ([#15](https://github.com/a1exk-dev/opencode-status-sidebar/pull/15)) (Aliaksandr Katkou)
- Add the `dev` Compose service that runs all checks with only Docker ([#15](https://github.com/a1exk-dev/opencode-status-sidebar/pull/15)) (Aliaksandr Katkou)
- Add the README, the contributor docs, the pull request template, and the bug report and feature request forms ([#15](https://github.com/a1exk-dev/opencode-status-sidebar/pull/15)) (Aliaksandr Katkou)
- Add the CI workflow with the required checks `check` and `image`, and the source-branch, auto-merge, and back-merge workflows ([#15](https://github.com/a1exk-dev/opencode-status-sidebar/pull/15)) (Aliaksandr Katkou)
- State opencode 2.5.1 as the minimum version in the README, the bug report form, and the bug reporting doc ([#38](https://github.com/a1exk-dev/opencode-status-sidebar/pull/38)) (Aliaksandr Katkou)
- Add the `build` script that writes `dist/tui.js` from `src/`, with the host imports as `opentui:runtime-module:*` ids ([#38](https://github.com/a1exk-dev/opencode-status-sidebar/pull/38)) (Aliaksandr Katkou)
- Add the Plugin `a1exk-dev.opencode-status-sidebar` in the package `@a1exk-dev/opencode-status-sidebar`, with the options `sidebar` and `statusLine` and the versions footer at the bottom of the sidebar ([#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Add a build step that puts the value of each JSON import into `dist/`, so that `dist/tui.js` holds the opencode-status-sidebar version ([#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Add the Status line on the session screen, with TTFT, PP, and TG of the last turn and the key hints `esc interrupt` and `ctrl+p commands` ([#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Add the Section container in the sidebar, so that a left click on a title row folds or expands a Section and the fold state stays after a restart ([#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Add the hint `esc again to interrupt` in the warning color to the Status line after the first `esc`, so that a user knows that the next `esc` stops the reply ([#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Add an error toast when opencode-status-sidebar cannot save the fold state ([#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Add the option `sidebarMode` with the values `"replace"` and `"append"`, so that a user can keep the opencode sidebar Sections and the opencode directory row with `"append"` ([#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Add a warning toast for an incorrect `sidebarMode` value, and a warning toast when `sidebar: false` and `sidebarMode` occur together ([#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Add the Theme name `inherit` after the opencode-status-sidebar version in the versions footer ([#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Add state marks, percentages in the color of their level, and colored content at the right of a title row for the Sidebar plugins. The marks need a Nerd Font in the terminal ([#102](https://github.com/a1exk-dev/opencode-status-sidebar/pull/102)) (Aliaksandr Katkou)
- Add a moving mark that shows the work in progress of a Sidebar plugin. The mark stops when the animations of opencode are off ([#102](https://github.com/a1exk-dev/opencode-status-sidebar/pull/102)) (Aliaksandr Katkou)
- Add list rows with a complete detail at the right edge, and long lists that open with a click on `↓ more`, for the Sidebar plugins ([#102](https://github.com/a1exk-dev/opencode-status-sidebar/pull/102)) (Aliaksandr Katkou)
- Add a tally at the right of a folded title row that shows a colored mark and a count for each state of a Sidebar plugin. The gaps get shorter in a narrow sidebar ([#102](https://github.com/a1exk-dev/opencode-status-sidebar/pull/102)) (Aliaksandr Katkou)
- Add the Header at the top of the sidebar, with the path of the session folder and the branch. The Header also shows the counts of commits, files, and stashes, and the changed lines ([#106](https://github.com/a1exk-dev/opencode-status-sidebar/pull/106)) (Aliaksandr Katkou)
- Add a refresh of the Header every 5 seconds, after the work of the agent, and after a checkout in a different terminal ([#106](https://github.com/a1exk-dev/opencode-status-sidebar/pull/106)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Context` below the Header, with the tokens of the last reply, the limit of the model, and a colored percentage. A bar and 3 rows show the tokens from the cache, the new input, and the last reply ([#110](https://github.com/a1exk-dev/opencode-status-sidebar/pull/110)) (Aliaksandr Katkou)
- Add `compacted` to `Context` after a compaction, and `~` before the values after an interrupted or failed reply. During a revert, `Context` shows the values from before the reverted messages ([#110](https://github.com/a1exk-dev/opencode-status-sidebar/pull/110)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Speed` below `Context`, with TTFT, PP, and TG of the last turn. When folded, the title row shows TG ([#117](https://github.com/a1exk-dev/opencode-status-sidebar/pull/117)) (Aliaksandr Katkou)
- Add a live estimate of TG to `Speed`, for example `~45 t/s`, that changes 2 times each second while a turn runs ([#117](https://github.com/a1exk-dev/opencode-status-sidebar/pull/117)) (Aliaksandr Katkou)
- Add a chart of TG to `Speed`, with 1 bar for each of the last 30 turns. The highest and the lowest TG are at the right edge. While a turn runs, the last bar moves with the estimate ([#117](https://github.com/a1exk-dev/opencode-status-sidebar/pull/117)) (Aliaksandr Katkou)
- Add the older turns of a resumed session to the chart of `Speed`, from the newest 200 messages of the session ([#117](https://github.com/a1exk-dev/opencode-status-sidebar/pull/117)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Todo` below `Speed`. A strip has 1 part for each item of the todo list, and the complete name of the item in progress is below it. When folded, the title row shows a mark and a count for each status ([#123](https://github.com/a1exk-dev/opencode-status-sidebar/pull/123)) (Aliaksandr Katkou)
- Add the full list to `Todo`. A left click on the body opens it with 1 row for each item, and the next left click closes it. The list strikes through the cancelled items ([#123](https://github.com/a1exk-dev/opencode-status-sidebar/pull/123)) (Aliaksandr Katkou)
- Add the last todo list of a resumed session to `Todo`, also when the list is older than the newest 200 messages. The chart of `Speed` can then show older turns ([#123](https://github.com/a1exk-dev/opencode-status-sidebar/pull/123)) (Aliaksandr Katkou)
- Add the text `todowrite is off` to `Todo` for a session with no list while the `todowrite` tool of opencode is off. The package gets the export `./server` for this text ([#123](https://github.com/a1exk-dev/opencode-status-sidebar/pull/123)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Skills` below `Todo`, with 1 row for each skill that the session used, the newest first. An icon and a text show the source of the skill, and the title row shows the used skills and all skills ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add the available skills to `Skills`. A click on `16 more available` opens the list of the skills that the session did not use. A click on a skill shows its description ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add a count for each source to the folded title row of `Skills`, after the loads in progress and the failed loads. In a narrow sidebar, the total replaces the counts of the sources ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add the folders of the opencode server to the sources of `Skills`. A source is then correct when the server has different folders than the TUI. With the Plugin only in `cli.json`, `Skills` uses the folders of the TUI process ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add the skills of the older messages of a resumed session to `Skills`. The Plugin now loads the full history of each session that you open, in pages of 200 messages. The chart of `Speed` can then show up to 30 turns in a long session ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add the skills of the subagents to `Skills`, also those of a subagent that a different subagent started. When only a subagent used a skill, `@` and the agent name replace the text of the source, for example `@review` ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `MCP` below `Skills`, with 1 row for each MCP server that has a call, a problem, or a connection in progress. A mark shows the state of the server, and a text shows its count of calls. The title row shows the connected servers and all servers ([#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add the error text and the tools of each server to `MCP`. A click on a server opens its full error text and 1 row for each called tool, with the count of calls and the count of failed calls ([#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add a tally to the folded title row of `MCP`: the servers with a call in progress, the servers with a problem or a connection in progress, and the count of all calls ([#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add the servers that are not used to `MCP`. A click on `2 not used` opens the list of these servers, with the source of each server: `user`, `project`, or `config` ([#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add the tool count of each connected server to the `not used` list of `MCP`. The server part gives this count, so the list does not show it with the Plugin only in `cli.json` ([#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add the calls of the older messages and of the subagents to `MCP`. When only subagents called a tool, `@` and the agent name show in the row of the tool, for example `@explore` ([#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Agents & shells` below `MCP`, with 1 row for each running subagent. The row shows the name, the agent type, and the elapsed time, and a nested subagent is below its parent. A click opens the session of the subagent (Aliaksandr Katkou)

### Removed

- Remove the `@opencode/plugin` peer ([#38](https://github.com/a1exk-dev/opencode-status-sidebar/pull/38)) (Aliaksandr Katkou)
- Remove the spinner, the key hints, and the shadow `session.interrupt` command of the Status line, because opencode draws its own spinner and key hints ([#68](https://github.com/a1exk-dev/opencode-status-sidebar/pull/68)) (Aliaksandr Katkou)
- Remove the speed stats TTFT, PP, and TG from the opencode footer row, and remove the option `statusLine`, so that the Plugin draws only in the sidebar ([#71](https://github.com/a1exk-dev/opencode-status-sidebar/pull/71)) (Aliaksandr Katkou)

### Fixed

- Fix the invisible versions footer in a light opencode theme, so that the footer takes its colors from the opencode theme ([#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Fix the blank rows of a Section in the terminal default color, so that these rows use the base text color of the opencode theme ([#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Fix the absent turns in `Speed`, the old list in `Todo`, and the absent skills in `Skills` after opencode dropped the messages of a session. The Plugin now loads the absent messages again after the return to the session ([#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
