# PROTOTYPE: the settings gear in the footer

Throwaway code. It helps to answer [How does the user open the settings view?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/159).

The real Sidebar runs in the real opencode TUI, and only its versions footer changes. The switcher above the footer changes the place, the sign, and the color of the gear. A click on the gear opens a placeholder dialog.

```sh
sh run.sh     # starts with variant A
sh run.sh C   # starts with variant C
```

The terminal must have more than 120 columns, because opencode hides the Sidebar in a narrow terminal. `run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Place of the gear |
| --- | --- |
| A | Right edge of the last row |
| B | Right edge of the first row |
| C | Directly after the Theme name |
| D | Right edge of the first row, with the word `settings` |

## Result

The Operator selected variant A on 2026-12-23, with the Nerd Font cog (U+F013) in the color `muted`. The issue holds the full decision.
