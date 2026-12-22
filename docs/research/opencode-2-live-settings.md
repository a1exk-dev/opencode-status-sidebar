# Settings that a Plugin can change while opencode runs

Question: which settings can a Plugin apply and save while opencode runs, with no restart? Ticket: [Which settings can a Plugin change while opencode runs?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/154).

## Verdicts

| #   | Question                                                      | Verdict                                                                                                                                              |
| --- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Can a Plugin change its slot claims after `setup`?            | YES. It can add and remove a claim at any time. To change `replace` to `append`, it removes the claim and adds a new one.                            |
| 2   | Can a Plugin read or write its options in `cli.json`?         | It can read them in `context.options`. The Plugin Context has no function that writes them.                                                          |
| 3   | Does the TUI load the Plugin again after an edit of the file? | YES, when the options of the Plugin change. The TUI runs the cleanup and then `setup` with the new options. An edit of a different setting does not. |
| 4   | What occurs when 2 TUI instances write at the same time?      | `storage.store` loses no write. For the same key, the last write stays. The other instance gets the new value.                                       |
| 5   | What occurs with a damaged file?                              | The store silently gives `initial`. The next write replaces the damaged file, so all other saved values are lost.                                    |
| 6   | What occurs with a value of an unknown form?                  | The store gives the value with no check. A top-level array is the worst case: each write then succeeds but saves nothing.                            |
| 7   | Does the saved file differ for each channel, project, server? | Only for each release channel. All projects and all servers use the same file.                                                                       |

Thus `sidebar` and `sidebarMode` can change live, and `storage.store` can save each setting of the map.

## Sources and versions

- Source: `anomalyco/opencode` at tag `v2.5.1` (the minimum version) and tag `v2.6.7` (the newest release on 2026-12-23).
- A path that starts with `tui/`, `cli/`, `plugin/`, `util/`, or `protocol/` is in `packages/<name>/src/`.
- These files are identical at the 2 tags: `tui/plugin/context.tsx`, `tui/plugin/api.tsx`, `tui/plugin/structure.ts`, `tui/plugin/render.tsx`, `tui/util/persistence.ts`, `tui/util/watch.ts`, `util/flock.ts`, and `plugin/tui/context.ts`. One line number is correct for the 2 tags.
- For other files, 2 line numbers are `v2.5.1` and then `v2.6.7`.
- **Read** marks a fact from the source. **Run** marks a fact from a run.

The runs used the released Linux binaries of the 2 versions on 2026-12-23. The terminal was tmux with 160 columns and 45 rows. Each home and XDG folder was a scratch folder on tmpfs. A throwaway Plugin did the claims and the writes. Unless the text says so, the 2 versions gave the same result.

## 1. Slot claims after `setup`

- **Read:** `context.ui.slot(claim)` returns a function that removes the claim (`plugin/tui/context.ts:546`, `tui/plugin/api.tsx:328-342`). The function has no check that limits it to `setup`.
- **Read:** The claims are in a Solid store, and the slots compute their content from this store (`tui/plugin/context.tsx:525-543`, `tui/plugin/render.tsx`, `Slot`). Thus a change draws at once.
- **Read:** A claim does not change after its registration (`tui/plugin/context.tsx:533`, the comment "Placements are immutable once registered").

**Run**, in an open session, with calls from a timer after `setup`:

| Action                                                         | Result on the screen                                                                |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Add `append: 'sidebar.content'`                                | The row appears next to the row of a different Plugin.                              |
| Add `replace: 'sidebar.content'`                               | Only the `replace` row stays.                                                       |
| Add `replace: 'sidebar.footer'`                                | The opencode footer disappears.                                                     |
| Remove the `replace` claim, and add `append` in one `batch`    | The `append` row and the row of the other Plugin appear.                            |
| Remove all claims                                              | The opencode items, the opencode footer, and the row of the other Plugin come back. |
| Add 2 `replace` claims of one Plugin, and then remove the last | The last claim wins. After its removal, the first claim draws again.                |

This is the pattern for a change of `sidebarMode`:

```tsx
batch(() => {
  release();
  release = context.ui.slot({ append: 'sidebar.content', render });
});
```

Limits:

- **Run:** A change of the claim unmounts the component and mounts it again. A signal inside the component loses its value. State outside the component stays.
- **Read:** With `replace` claims of 2 Plugins on one path, the Plugin that opencode enabled last wins (`tui/plugin/structure.ts:71-84`, `tui/plugin/context.tsx:522-524`). The time of the claim does not change this sequence. Thus a new claim cannot win against a later Plugin.
- **Read:** In this repo, `sidebar: false` also stops the background data, the toasts, and the dialogs, because `src/tui.tsx` starts all of them in one `if (options.sidebar)`. A live `sidebar` setting must start and stop these parts too, or the spec must keep some of them on.

## 2. Options in `cli.json`

### Read and write

- **Read:** `context.options` has the `options` of the `plugins` entry, or `{}` when the entry has none (`tui/plugin/api.tsx:178`). The type is read-only (`plugin/tui/context.ts:553`).
- **Run:** An assignment to `context.options` gave no error and changed nothing.
- **Read:** The host has an `update` function for `cli.json` (`cli/config/config.ts:83`, `:88`), but the Plugin Context does not give it (`plugin/tui/context.ts:552-573`). A run printed the keys of the context, and none of them is for the config.
- **Read:** `client.config` has `experimental.config.update`. It changes the configuration of the server, not `cli.json` (`protocol/groups/config.ts:35-42`). Options from the server configuration do not reach the TUI, because the TUI takes only the target of a server plugin (`tui/plugin/context.tsx:318-322`).
- A Plugin runs in the TUI process, so it can change the file with `node:fs`. I did not run this. It has these problems:
  - The Plugin Context gives no path of the file.
  - The file can hold comments, and `JSON.stringify` deletes them.
  - The host uses a lock for its own writes (`cli/config/config.ts:52-63`, `:51-62`), and the Plugin Context does not give this lock.
  - `OPENCODE_CLI_CONFIG_CONTENT` has priority over the file (`cli/config/config.ts:32-34`, `mergeRecords`).
  - The write changes the options, so the TUI runs the cleanup and `setup` of the Plugin.

### An edit by the user

**Read:** The TUI watches the folder of `cli.json` (`tui/config/index.tsx:376`, `:390-391` and `:386`, `:400-401`). A change of the `plugins` list starts a comparison of the Plugins (`tui/plugin/context.tsx:544-555`). The TUI starts a Plugin again only when its version or its options changed (`:431-440`, `:749-754`), or when the list of Plugins or its sequence changed (`:421-430`).

**Run**, with an edit of the file while the TUI ran:

| Edit of `cli.json`                          | Result                                                                                                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| The options of the Plugin change            | Cleanup, and then `setup` with the new options.                                                                                                 |
| A different setting changes (`scroll`)      | No cleanup and no `setup`.                                                                                                                      |
| The sequence of the 2 Plugins changes       | Cleanup and `setup`, also with the same options.                                                                                                |
| The user removes the entry, or adds `-<id>` | Cleanup. The claims disappear.                                                                                                                  |
| The user adds the entry again               | `setup`.                                                                                                                                        |
| The file is damaged (cut JSON)              | `v2.5.1`: the TUI uses an empty config, so it runs the cleanup and the Plugin disappears until the user corrects the file. `v2.6.7`: no change. |

- **Run:** The packed tarball of this repo also reacts. With `sidebarMode: "append"`, then `"replace"`, then `sidebar: false`, then `{}`, the sidebar changed after each edit with no restart.
- **Run:** An open dialog of the Plugin stays on the screen after the TUI starts the Plugin again. It belongs to the old `setup` call. The cleanup of the Plugin must close it.
- **Read:** `OPENCODE_DISABLE_FILEWATCHER` turns off the watch (`tui/util/watch.ts`, `safeWatch`). An edit then needs a restart.
- **Read:** `v2.6.7` keeps the last correct config after a read failure (`cli/config/config.ts:82`). `v2.6.0` is the first release after `v2.5.1`, and it already has this code.

## 3. `storage.store`

### How it works

**Read** (`tui/context/storage.tsx`, `createStorage`):

1. A write takes a lock for the file, reads the file again, and calls the mutation on that content.
2. Then it writes a temporary file and renames it.
3. Only then it changes the store in memory (`:72-90` and `:75-93`).
4. Each TUI instance watches the folder and reads its stores again 50 ms after the last change (`:115-119` and `:118-122`).

### 2 TUI instances

- **Run:** 2 instances each added 1 to the same counter 1500 times, in the same second. The file had 3000, so no write was lost. The other keys of each instance also stayed.
- **Run:** 2 instances wrote a different value to the same key within 40 ms. The file kept the last write, and the 2 instances then showed that value.
- **Run:** The store still has the old value directly after the call. It has the new value when the promise resolves. In the runs this took 0 to 2 ms with a free lock.
- **Run:** With a lock that a different process held for about 1.5 s, the promise and the screen value waited about 2 s.
- **Read:** A lock of a crashed process becomes invalid after 60 s, and a write waits for a maximum of 5 minutes (`util/flock.ts:24-29`). **Run:** A lock with an age of 90 s caused no wait.
- **Run:** When the folder is read-only, the promise rejects with `EACCES`, and the store keeps the old value. `toastFailedWrite` in `src/toast.ts` handles this case.

### Damaged files and unknown values

**Run**, with a TUI that ran while the file changed. The Plugin had `initial` with 3 keys, and then it set the key `y`:

| Content of the file                     | The store gives                                         | The file after the write         |
| --------------------------------------- | ------------------------------------------------------- | -------------------------------- |
| Cut JSON, or an empty file              | `initial`                                               | `initial` and `y`                |
| `null`, `7`, or `"txt"`                 | `initial`                                               | `initial` and `y`                |
| No file                                 | `initial`                                               | `initial` and the new key        |
| `{}`                                    | `{}`. The keys of `initial` are absent.                 | Only `y`                         |
| An object with values of a wrong type   | The wrong values                                        | The wrong values and `y`         |
| An object with a key of a newer version | The unknown key too                                     | The unknown key and `y`          |
| `[]` or `[1,2]`                         | The old keys, and for `[1,2]` also the keys `0` and `1` | No change. The promise resolves. |

- **Run:** A cut file at the start of the TUI also gives `initial`.
- **Read:** The host catches each read error and gives no message (`:62-68` and `:65-71`). A Plugin cannot find out that the file was damaged.
- **Read:** The host uses `initial` only as a full replacement. It does not add missing keys of `initial` to a saved object. Thus a Plugin must apply a default for each absent key when it reads the store.
- **Read:** The host makes no type check. Thus a Plugin must examine each value when it reads the store.
- **Read and run:** The first call for a file fixes `initial` until the TUI exits, also after the TUI starts the Plugin again (`:59-60` and `:62-63`).
- A write that changes only its own keys keeps the unknown keys of a newer version. A write that replaces the full object deletes them.

### Place of the file

The file is `<state>/opencode/<channel>/tui/plugin.<id>.<key>.json`. `<state>` is `$XDG_STATE_HOME`, or `~/.local/state` (**read:** `util/global-roots.ts`, `tui/plugin/api.tsx:231`, `tui/context/storage.tsx:52-58` and `:54-61`).

| Condition                                        | Same file? | Evidence                                                                                           |
| ------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------- |
| 2 project folders                                | Yes        | **Run**                                                                                            |
| The private server, and a server with `--server` | Yes        | **Run**                                                                                            |
| A different release channel                      | No         | **Run** with `OPENCODE_TUI_CHANNEL=beta`. Read: `cli/commands/handlers/default.ts:114` and `:110`. |
| `v2.5.1` and `v2.6.7`                            | Yes        | **Run:** each of the 2 binaries has the channel `latest`.                                          |

- The file is on the computer of the TUI, also with a remote server.
- `v2.6.7` has an option `perServer` that adds a hash of the server address to the file name (`tui/context/storage.tsx:13`, `:60`). In the run it worked for a Plugin. The Plugin types do not have it, and `v2.5.1` ignores it. Do not use it.

## Limits for the design

- When `cli.json` and the store can both hold a setting, the spec must say which one wins. The Plugin can see if the user set an option, because an absent option is `undefined`.
- A Plugin cannot save a setting back to `cli.json` with a public function.
- The user can edit `cli.json` while the settings view is open. The TUI then runs the cleanup and `setup`, and the cleanup must close the dialog.
- One damaged file loses all the values in it. Separate keys of `storage.store` make separate files, so they limit the loss.
- A setting shows its new value only after the write. A slow lock delays the screen.

## Not verified

- A Plugin that changes `cli.json` with `node:fs`.
- A home folder on a network file system, and macOS and Windows.
- A real beta release. The run changed only the channel name with the environment variable.

<!-- cspell:ignore anomalyco tmpfs EACCES FILEWATCHER -->
