# PROTOTYPE: the speed stats Sidebar plugin

Throwaway code. It answers [How does the speed stats Sidebar plugin look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/82).

8 variants in the real opencode TUI, with 9 states of fake turns. The real `turnStats` of `src/plugins/speed/stats.ts` calculates the values. The bottom of the sidebar has 4 switchers: the variant, the state, the sign of the live estimate, and the names of the values. A click on the `Speed` title row folds the Sidebar plugin.

```sh
sh run.sh     # starts with variant D2, the final version
sh run.sh C   # starts with variant C
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: 1 row for each value, with the name at the left and the value at the right |
| B | Where the time went: a bar for the wait and the reply, then a row for each with its time and its speed |
| C | 1 row for all values. When folded, the title row holds the 3 values |
| D | 3 columns, and a chart of TG for the last turns |
| D1 | Second round: D with aligned columns and a full-width chart |
| D2 | Second round: a chart with 3 rows, and the highest and the lowest value at the right |
| D3 | Second round: a chart for each value, with no columns |
| D4 | Second round: the change of TG during this turn |

## Result

The Operator selected variant D2 on 2026-12-22, with `~` for the live estimate, the names TTFT, PP, and TG, and a dash for each value that is not there. `D2` in `variant-d2.tsx` holds this final version. The issue holds the full decision.
