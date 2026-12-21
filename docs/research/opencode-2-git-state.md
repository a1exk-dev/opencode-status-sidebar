# How the Header gets a fresh path and git state in opencode 2

This document answers the ticket [How does the Header get a fresh path and git state?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/74). It gives facts and options. It makes no design decision.

## Result

- opencode gives the path, the branch, the default branch, and changed lines for each file. A `git` process must give ahead, behind, stashes, the staged and modified split, the untracked count, and the short SHA of a detached HEAD.
- One command gives all of the `git` values: `git --no-optional-locks status --porcelain=v2 --branch --show-stash`.
- opencode sends an event when `HEAD` changes. It sends no event for `git add`, `git commit`, or an edit of a file outside the agent. Only a timer finds these changes.
- `data.location.vcs.info` is not reliable alone. On a first visit to a folder with a detached HEAD, the value looks the same as a folder with no repo, and it stays wrong.
- After a change of the session tab, `context.location` can be `undefined` for some milliseconds. The session location is correct at once.

## Sources and method

- **Source reading:** `anomalyco/opencode` at tag `v2.5.1` (the minimum version) and at tag `v2.6.7` (the newest 2.x tag on 2026-12-21). Each `path:line` is at `v2.5.1` and relative to `packages/`, unless the text gives a different tag.
- **Runs:** the release binaries of `v2.5.1` and `v2.6.6` on Linux. A throwaway Plugin wrote each event and each value to a log. The runs used scratch XDG folders, scratch repos, git 2.56.1, and no model. "Run" below means that the two versions gave the same result.
- **Newest version:** `v2.6.7` has a tag but no release binary, so I did not run it. These files are byte-identical at `v2.5.1`, `v2.6.6`, and `v2.6.7`:
  - `core/src/vcs.ts`
  - `core/src/plugin/vcs/git.ts`
  - `core/src/filesystem/location-watcher.ts`
  - `tui/src/context/location.tsx`
  - `tui/src/plugin/api.tsx`
- **Types:** `plugin/src/tui/context.ts` and `schema/src/vcs.ts` are identical at `v2.5.1` and `v2.6.7`.
- **Changed files:** `core/src/filesystem/watcher.ts` and `core/src/project.ts` differ between `v2.5.1` and `v2.6.7`. They are identical at `v2.6.6` and `v2.6.7`, so the `v2.6.6` run covers their new code.

## Which values opencode gives

| Value | From opencode | From `git` |
|---|---|---|
| Path | `data.session.get(sessionID).location.directory`, or `context.location.directory` | Not necessary |
| Branch | `data.location.vcs.info(location).branch.current` (reactive), or `client.vcs.get` | `# branch.head` |
| Default branch | `branch.default` of the same value | Not necessary |
| Ahead, behind | Not available | `# branch.ab +1 -1` |
| Upstream name | Not available | `# branch.upstream origin/main` |
| Staged, modified | Not available as 2 counts | The 2 status letters of each `1` and `2` line |
| Untracked | Not available as a count | Each `?` line |
| Stashes | Not available | `# stash 1`, with `--show-stash` |
| Changed lines | The sum of `additions` and `deletions` of `client.vcs.status` | `git diff --numstat HEAD` |
| Short SHA | Not available | `# branch.oid` |

Evidence:

- `VcsInfo` has only `provider`, `branch.current`, and `branch.default` (`schema/src/vcs.ts:6-15`).
- A file in `client.vcs.status` has only `file`, `additions`, `deletions`, and `status`. The status is `added`, `deleted`, or `modified` (`schema/src/vcs.ts:35-40`).
- opencode maps an untracked file and a new staged file to the same status, `added` (`core/src/plugin/vcs/git.ts:183-189`). In the run, `untracked.txt` and `staged-new.txt` had the same fields.
- The other `vcs` calls are `init`, `base`, `branch.list`, and `diff` (`protocol/src/groups/vcs.ts:35-125`). None of them gives ahead, behind, or stashes.

### Differences between `client.vcs.status` and `git`

- **Folder scope:** `client.vcs.status` reads only the folder of the location, because its commands end with `-- .` (`core/src/plugin/vcs/git.ts:382-385`, `:411-418`). In the run, a location in the subfolder `sub` gave 1 file, but `git status` gave the full repo with 7 entries.
- **Untracked files:** `client.vcs.status` lists each untracked file (`core/src/plugin/vcs/git.ts:615-616`). A plain `git status` lists an untracked folder as one entry. In the run, a folder with 2 files gave 2 rows and 1 row.
- **Changed lines:** `client.vcs.status` counts the lines of untracked files (`core/src/plugin/vcs/git.ts:97-109`). `git diff --numstat HEAD` does not list untracked files.
- **Errors:** when the provider fails, `client.vcs.status` gives an empty list (`core/src/vcs.ts:234-246`). A failure and a clean repo look the same.

### The `git` process

A Plugin can start `git` with `execFile` from `node:child_process`. In the run, this worked, and one status command took 1 to 2 ms in a very small repo. This document has no time for a large repo with the command below.

```sh
git --no-optional-locks status --porcelain=v2 --branch --show-stash
```

`--show-stash` with `--porcelain=v2` needs git 2.35 or newer ([release notes](https://github.com/git/git/blob/master/Documentation/RelNotes/2.35.0.adoc)). An older git needs `git stash list` as a second process.

The TUI has the option `--server`, which connects to a server URL (`cli/src/commands/commands.ts:22-27`). `client.vcs` runs on the server, but a `git` process of the Plugin runs on the machine of the TUI. I did not run this case.

## Which events can start a refresh

| Change | Event that arrives | Evidence |
|---|---|---|
| Checkout of a different branch | `filesystem.changed` and `vcs.branch.updated` | Run, about 15 ms after the command |
| Branch to detached HEAD | The same 2 events. `vcs.branch.updated` has no `branch`. | Run |
| Detached HEAD to a different commit | Only `filesystem.changed` | Run |
| `git add` or `git commit` on a branch, outside the agent | No event | Run |
| `git init` in a folder with no repo | No event | Run |
| A command that the user starts in the session | `shell.created`, `session.shell.started`, `shell.exited`, `session.shell.ended` | Run, with `client.session.shell` |
| A tool call of the agent | `session.tool.success` or `session.tool.failed` | Types (`client/src/promise/generated/types.ts:2543`, `:2561`). An [earlier run](https://github.com/a1exk-dev/opencode-status-sidebar/issues/17) saw `session.tool.success`. |
| The end of the agent work | `session.execution.succeeded`, `.failed`, or `.interrupted` | Types (`client/src/promise/generated/types.ts:1670-1690`). An earlier run saw `.succeeded`. |
| Move of a session to a different folder | `session.moved` | Run |

**Correction:** `filesystem.changed` does arrive in a Plugin. opencode watches only the `HEAD` file of the repo (`core/src/filesystem/location-watcher.ts:33-39`). The earlier result stays correct for edits of project files.

More facts:

- `vcs.branch.updated` arrives only when the branch name changes (`core/src/vcs.ts:142-146`).
- The two events also arrive for a folder that is not on the screen. In the run, a checkout in a linked worktree sent its events while the main checkout was on the screen. `event.location.directory` names the folder.
- opencode keeps a loaded folder active with no idle limit (`core/src/location-services.ts:172`). The Plugin thus gets the events of each folder that the TUI opened before.
- No event tells about a fetch, a push, a new stash, or an edit in an editor. This comes from the source: the watcher has only the `HEAD` file as its target. I ran only `git add` and `git commit`.

### Options for the refresh

- **Events only:** no work while the TUI is idle. The Header misses each change that the user makes in a different terminal, except a checkout.
- **Events and a timer:** the timer finds the other changes. `claude-tui` uses this option with 5 seconds.
- **Watch of the git folder by the Plugin:** a watch of `index`, `HEAD`, and the refs finds `git add` and `git commit`. It does not find an edit of a file. I did not test this option.

## How each repo state looks

All rows come from the run. `vcs` is the result of `client.vcs.get` after the folder loaded.

| State | `vcs` | `git status --porcelain=v2 --branch` |
|---|---|---|
| Branch with upstream | `{provider: "git", branch: {current: "main", default: "main"}}` | `# branch.ab +1 -1` |
| Repo with no upstream | The same as a branch with upstream | No `# branch.upstream` line and no `# branch.ab` line |
| Detached HEAD | `{provider: "git", branch: {default: "main"}}` | `# branch.head (detached)` and the full SHA in `# branch.oid` |
| No repo | `{branch: {}}` | Exit code 128 |
| Repo with no commit | `{provider: "git", branch: {current: "main"}}` | `# branch.oid (initial)` |

`provider` is `git` or a different provider. opencode also has a Mercurial provider (`core/src/plugin/vcs/hg.ts`). In a Mercurial repo, the `git` command does not give the state.

### Worktree

Compare `project.directory` with `project.canonical`. When they are different, the folder is in a linked worktree.

```ts
const isWorktree = info.project.directory !== info.project.canonical;
```

| Folder in the run | `directory` | `project.directory` | `project.canonical` |
|---|---|---|---|
| Main checkout | `main` | `main` | `main` |
| Subfolder of the main checkout | `main/sub` | `main` | `main` |
| Linked worktree | `wt` | `wt` | `main` |
| Worktree of a bare repo | `barewt` | `barewt` | `bareroot.git` |

**Correction:** an earlier result compares `location.directory` with `project.canonical`. That test is wrong in a subfolder of the main checkout: it calls the subfolder a worktree.

- `context.location` has the `project` field at runtime, but its type is `LocationRef` with no `project` (`plugin/src/tui/context.ts:554`). `client.location.get({ location })` gives the same data with a type (`client/src/promise/generated/types.ts:527-530`).
- A worktree and its main checkout share the stashes. In the run, the worktree also showed `# stash 1`.
- For a bare repo, `project.canonical` is the bare folder, not a checkout.

### Two traps in `data.location.vcs.info`

1. **A detached HEAD can look like no repo.** On the first visit to a folder, the TUI can read the value before the git provider loads. The store then has `{branch: {}}`. `vcs.branch.updated` corrects the store only when a branch name exists.
   - In the run, the store of a detached repo was still `{branch: {}}` after 5 seconds. A direct `client.vcs.get` gave the correct value.
   - `data.location.vcs.invalidate(location)` and then `data.location.vcs.sync(location)` corrected the store.
2. **`git init` stays invisible.** After `git init` in a loaded folder, `client.vcs.get` still gave `{branch: {}}`. opencode finds the repo when it loads the folder (`core/src/location.ts:32-37`). A `git` process of the Plugin does not use this stored value.

## What the location shows after a change of the session tab

The session screen sets the TUI location to the location of its session (`tui/src/routes/session/index.tsx:209-213`, `v2.6.7`: `:219-223`). `context.location` is the loaded data of that location (`tui/src/context/location.tsx:21`, `tui/src/plugin/api.tsx:179-181`). It is a reactive getter.

| Value in the `sidebar.content` slot | First visit to a folder | Later visit |
|---|---|---|
| `data.session.get(sessionID).location.directory` | Correct at once | Correct at once |
| `context.location` | `undefined` first, then correct after 5 to 15 ms | Correct at once |
| `data.location.vcs.info(sessionLocation)` | `undefined`, then possibly `{branch: {}}`, then correct after about 150 ms | Correct at once |
| `data.location.vcs.info(context.location)` | **The branch of the start folder**, until `context.location` is set | Correct at once |

- The wrong branch in the last row comes from the default. `vcs.info(undefined)` reads the folder where the TUI started (`client/src/solid/data.ts:1706`).
- The times are from small repos on one machine. A folder with many files or a slow disk can need more time.
- After `client.session.move`, the session location in the slot changed at once. `context.location` was `undefined` again for a short time.
- `process.cwd()` in the Plugin gave the start folder. The Plugin must give `cwd` to each `git` process.
- When the user changes the tab while a `git` process runs, the result belongs to the previous folder. This follows from the two facts above. I did not run this case.

## How `claude-tui` reads and refreshes the values

Source: the local clone of `claude-tui` at commit `2c447aa`.

- **Commands** (`ctui/hooks/register.tsx`, `refreshGit`): first `git --no-optional-locks status --porcelain=v2 --branch`. When the exit code is 0, `git stash list` and `git diff --numstat HEAD` run at the same time.
- **Parser** (`ctui/hooks/git.ts`, `parseGit`):
  - A file with staged and unstaged changes counts in both counts.
  - A conflict counts as modified.
  - A binary file counts 0 lines.
  - A detached HEAD shows the first 7 characters of the SHA.
  - With no upstream, ahead and behind are `undefined`.
- **Refresh:** at the start of the session, every 5 seconds, and after each `Edit`, `Write`, `NotebookEdit`, or `Bash` tool call.
- **Overlap:** only one refresh runs at a time. A request during a refresh starts one more refresh after it.
- **Redraw:** `claude-tui` writes the state only when the new value is different.
- **No repo:** the Header shows only the path.
- **Worktree:** the code has no worktree value.

A Plugin for opencode can use the same commands and parser. `session.tool.success` and `session.tool.failed` take the place of the tool hook.

## What I did not verify

- A run of `v2.6.7`, because it has no release binary. The identical files above support the same result.
- The three `session.execution.*` events and `session.tool.failed` in this run, because the run used no model.
- `git` in the Plugin with `--server` to a different machine.
- The time of `git status` with untracked files in a large repo. An [earlier run](https://github.com/a1exk-dev/opencode-status-sidebar/issues/17) measured only `client.vcs.status`: 33 to 35 ms with 16,164 files.
- macOS, Windows, Mercurial repos, submodules, and repos with the `reftable` format.
