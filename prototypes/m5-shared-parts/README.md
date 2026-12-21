# PROTOTYPE: shared parts of the Sidebar plugins

Throwaway code. It answers [How do the shared parts of the Sidebar plugins look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/79).

4 variants in the real opencode TUI, with fake data. The bottom of the sidebar has the switcher.

```sh
sh run.sh      # starts with variant A
sh run.sh C    # starts with variant C
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: Nerd Font circles, a thin bar, a "more" row |
| B | Plain Unicode, no row limit, the sidebar scrolls |
| C | No marks: a colored edge, 2 lines for each row, an inner scroll box |
| D | Groups: the active rows first, the other rows as one line for each state |

## Result

The Operator selected variant A on 2026-12-21, with a moving mark in the title row of a folded Sidebar plugin. The issue holds the full decision.
