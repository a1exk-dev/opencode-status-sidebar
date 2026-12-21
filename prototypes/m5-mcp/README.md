# PROTOTYPE: the MCP Sidebar plugin

Throwaway code. It answers [How does the MCP Sidebar plugin look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/85).

5 variants in the real opencode TUI, with 10 states of fake MCP servers. The bottom of the sidebar has 7 or 8 switchers. The first switcher changes the variant. A click on the `MCP` title row folds the Sidebar plugin.

```sh
sh run.sh     # starts with variant C2
sh run.sh C   # starts with variant C
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: 1 row for each server, with the mark of the state, the source, and the tool count |
| B | The servers with a problem come first, with the full error text. The connected servers share a few rows of names |
| C | The calls of this session: the running tools and the count of calls. The servers without a call are behind 1 row |
| D | The look of the skills Sidebar plugin: an icon for the source. A click on a server opens a card with an action |
| C2 | Second round: C, where a click on a server folds and opens its calls or its error text |

The actions in the card of variant D do nothing.

## Result

The Operator selected variant C2 on 2026-12-22, with 1 row for each tool, folded at the start, the problems and the running servers first, and the source and the tool count for the servers that are not used. The folded title row shows the work, the problems, and the count of calls. A tool that only a subagent called shows the agent name. The other options stay in the switchers. The issue holds the full decision.
