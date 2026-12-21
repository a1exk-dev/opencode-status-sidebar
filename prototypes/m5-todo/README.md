# PROTOTYPE: the todo Sidebar plugin

Throwaway code. It answers [How does the todo Sidebar plugin look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/83).

5 variants in the real opencode TUI, with 12 states of fake todo lists. The bottom of the sidebar has 6 switchers: the variant, the state, the rows of a long list, the cancelled items, the hint for the click, and the empty list. The switcher for the long list changes only variant A, and the switcher for the hint changes only variant D2. A click on the `Todo` title row folds the Sidebar plugin.

```sh
sh run.sh     # starts with variant D2, the final version
sh run.sh C   # starts with variant C
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: 1 row for each item, a maximum of 8 rows, and a "more" row |
| B | Now and next: a bar, the complete name of the item in progress, and the next 3 items. When folded, the title row names the current item |
| C | The finished items are 1 row that opens on a click. The open items follow |
| D | A strip with 1 part for each item, and only the item in progress. A click opens the list |
| D2 | Second round: D with a strip that always has the full width, a "more" row, and the folded title row of A |

## Result

The Operator selected variant D2 on 2026-12-22, with cancelled items struck through, the "more" row, and a text row for an empty list. The issue holds the full decision.
