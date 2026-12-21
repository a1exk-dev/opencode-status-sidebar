# PROTOTYPE: the Header

Throwaway code. It answers [How does the Header look?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/80).

4 variants in the real opencode TUI. The bottom of the sidebar has the switcher for the variant and for the git state. 7 states use fake data. The `live` state reads a real folder with `git status` every 5 seconds.

```sh
sh run.sh                 # starts with variant A
sh run.sh C               # starts with variant C
sh run.sh A ~/some/repo   # the live state reads ~/some/repo
```

`run.sh` uses scratch config and data folders. It does not change your opencode settings or sessions.

| Variant | Idea |
| --- | --- |
| A | The `claude-tui` look: the path, a blank row, then 3 rows with Nerd Font icons, and a double rule |
| B | 2 rows: the folder name and its parent, then the branch with the counts at the right |
| C | Words and no symbols: a label at the left and a value at the right, always the same number of rows |
| D | A filled card with no rule: the repo and the branch as a chip, then a sentence and a bar of the changed lines |

## Result

The Operator selected variant A on 2026-12-21, with 2 rows for a long path, 2 rows for a long branch name, and an icon for a worktree. `variant-a.tsx` holds this final version. The issue holds the full decision.
