# PROTOTYPE: the skills Sidebar plugin

Throwaway code. It answers [What does the skills Sidebar plugin show, and how does it look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/84).

5 variants in the real opencode TUI, with 10 states of fake skills. The bottom of the sidebar has 5 switchers: the state, the order, the skills of subagents, the icons, and the folded title row. The argument of `run.sh` selects a different variant. A click on the `Skills` title row folds the Sidebar plugin.

```sh
sh run.sh     # starts with variant D2, the final version
sh run.sh C   # starts with variant C
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: a log of the used skills, a maximum of 4 rows, and a "more" row |
| B | 1 group for each agent: this session, then each subagent |
| C | The tokens that each skill takes in the model context. A skill that a compaction removed is `gone` |
| D | The used skills, then all available skills behind 1 row. A click on a skill shows its description |
| D2 | Second round: D with an icon for each source of a skill |

The switcher for the order does not change variant C. The switcher for the agent name does not change variant B.

## Result

The Operator selected variant D2 on 2026-12-22, with the gray outline icons, the source text at the right, the agent name for the skills of subagents, the newest skill first, and a count for each source in the folded title row. The other icon sets and options stay in the switchers. The issue holds the full decision.
