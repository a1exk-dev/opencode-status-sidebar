# PROTOTYPE: the agents and shells Sidebar plugin

Throwaway code. It answers [How does the agents and shells Sidebar plugin look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/88).

4 variants in the real opencode TUI, with 9 states of fake subagents and shells. The bottom of the sidebar has 9 switchers. The first switcher changes the variant. A click on the `Agents & shells` title row folds the Sidebar plugin.

```sh
sh run.sh     # starts with variant C
sh run.sh A   # starts with variant A
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: 1 row for each task, with the mark, the name, the agent type, and the time |
| B | 2 rows for each task: the name has more room, and the second row shows the agent type and the newest tool call |
| C | A group for the subagents and a group for the shells. The shell of a subagent shows `@` and the agent type |
| D | A time line: a bar for each task on 1 shared scale |

A click on a task opens nothing. The line above the switchers shows what the click will open.

## Result

The Operator selected variant C on 2026-12-22, with the nested subagents below their parent, the ended subagents below the two groups, 1 row for the reason of a failure, and no foreground shells. The folded title row shows the running subagents, the running shells, and the failed subagents. The other options stay in the switchers. The issue holds the full decision.
