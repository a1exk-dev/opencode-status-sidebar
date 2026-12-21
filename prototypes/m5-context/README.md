# PROTOTYPE: the context Sidebar plugin

Throwaway code. It answers [How does the context Sidebar plugin look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/81).

11 variants in the real opencode TUI, with 8 states of fake data. The bottom of the sidebar has the switcher for the variant and for the state. A click on the `Context` title row folds the Sidebar plugin.

```sh
sh run.sh     # starts with variant T1, the final version
sh run.sh C   # starts with variant C
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: a thin bar with the percentage, then the tokens and the limit |
| B | What fills the window: a bar with 3 colors, a row for each part, and the total in the title row |
| C | 1 row and no bar: the tokens at the left and a colored percentage at the right |
| D | The room that is left: a grid of 40 cells, and the free tokens first |
| B1 | Second round: the parts of B with a thin bar in the color of the level |
| B2 | Second round: B1 with a second bar for the share of each part |
| B3 | Second round: 1 bar, where the color is the level and the textures are the parts |
| T1 | Third round: B with a different texture for each part: `█`, `▓`, and `▒` |
| T2 | Third round: B with `▓` for the filled part |
| T3 | Third round: B with `■` and `□` |
| T4 | Third round: B with braille dots |

## Result

The Operator selected variant T1 on 2026-12-21. T1 is variant B with a texture for each part, and with these states: 0 before the first reply, `compacted` after a compaction, `~` after an interrupted reply, and `no limit known`. `T1` in `variant-b.tsx` holds this final version. The issue holds the full decision.
