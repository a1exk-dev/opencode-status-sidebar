# Plugin ids in opencode 2: one id for each package

Question: can one npm package ship more than one TUI Plugin id? Ticket: [Can one npm package ship more than one TUI Plugin id?](https://github.com/a1exk-dev/opencode-tui/issues/43).

Each citation gives `path:line` at tag `v2.5.1`, relative to the root of the repo `anomalyco/opencode`. The source list at the end gives the URLs. Each cited file is identical at `v2.6.4`, except where the text says so. The packaging facts (the `./tui` export, `dist/tui.js`, the installer) are in the M2 report of [How must a TUI Plugin package for an npm install?](https://github.com/a1exk-dev/opencode-tui/issues/23). The facts about `-opencode.sidebar.*` are in the M2 report of [Can a Plugin add a sidebar of foldable Sections, and where can the sidebar go?](https://github.com/a1exk-dev/opencode-tui/issues/18). This document does not repeat them.

## Verdicts

| # | Question | Verdict | Key source |
|---|---|---|---|
| 1 | Can one entry file define 2 or more Plugins with `Plugin.define({ id })`? | NOT POSSIBLE. The loader reads only the `default` export, and the `default` export must be one Plugin. An array fails. Named exports are ignored. One package gives one TUI id. | `packages/tui/src/plugin/context.tsx:712-714`, `:760-770`, `packages/plugin/src/host.ts:58` |
| 2a | How does `/plugins` show an id? | One row for each loaded Plugin, with the id as the title. A failed package shows its config entry text as the title. | `packages/tui/src/feature-plugins/system/plugins.tsx:56-67`, `:275-278` |
| 2b | Can a user turn off one id with `-<id>` in `cli.json`? | POSSIBLE, but only for the full package, because a package has one id. The `-<id>` config entry must come after the config entry of the package. | `context.tsx:335-341` |
| 2c | Do wildcards work for third-party ids? | POSSIBLE. `*` and `<prefix>.*` match any id, built-in or third-party. | `context.tsx:666-668` |
| 3a | Rules for an id | The id must be a non-empty string. The source has no other rule for characters or namespaces. Two Plugins with one id: the later config entry wins, and the earlier Plugin disappears with no error. | `context.tsx:760-770`, `:407-414` |
| 3b | Built-in ids | `opencode.<area>` or `opencode.<area>.<part>`, for example `opencode.sidebar.todo` and `opencode.prompt.footer`. | Table in "Built-in ids" |
| 3c | Id of opencode-skills-autocomplete | `opencode-skills-autocomplete`, the npm package name. That Plugin targets opencode 1.x. | `~/Projects/opencode-skills-autocomplete/src/tui.ts:253-255` |

A scratch run on opencode v2.5.1 confirmed verdicts 1, 2a, 2b, 2c, and 3a. The section "Scratch run" gives the result.

## 1. One entry file gives one Plugin

The loader of opencode resolves one TUI entry file for each package and reads one Plugin from that file.

- `Host.resolve` looks up only the subpath `tui` (`packages/plugin/src/host.ts:58`). At `v2.6.4` the same call is at `host.ts:70`. One package has one `./tui` export, so one package has one entry file.
- `resolvePlugin` imports the entry file and accepts the module only when `mod.default` passes `isPlugin` (`packages/tui/src/plugin/context.tsx:712-714`). Else it throws `Invalid V2 TUI plugin module: <spec>`.
- `isPlugin` accepts one object with a non-empty string `id` and a function `setup` (`context.tsx:760-770`). An array has no `id`, so `isPlugin` rejects an array.
- The loader never reads a named export. `resolvePlugin` returns `{ plugin: mod.default }`, and the reconcile step adds one item to the desired set for each config entry (`context.tsx:407-414`).
- `Plugin.define` returns its argument with no change (`packages/plugin/src/tui/plugin.ts:7-14`). It registers nothing.
- The docs say the same: "A TUI part declares its own `id`" (`services/site/src/docs/content/build/plugins/index.mdx:53-55`).

### Methods that do not give a second id

- A second config entry for the same package (for example `pkg` and `pkg@1.0.0`) loads the same `default` export. The two config entries give the same id, so the later config entry replaces the earlier one (`context.tsx:407-414`).
- A config entry that names a file, not a folder, is skipped (`context.tsx:350-358`). A local config entry must name a folder with its own `tui` entry file.

### What one Plugin can do instead

One Plugin can register claims on more than one slot, for example `sidebar.content` and `prompt.footer`. The M2 reports show both slots. To let the user turn off one part of the Plugin, the object form of a config entry passes options to the Plugin (`services/site/src/docs/content/cli/plugins.mdx:36-49`). `setup` reads them as `context.options`. Two separately switchable ids need two npm packages.

## 2. The `/plugins` dialog and the `-<id>` config entry

### How `/plugins` shows an id

- The dialog lists the built-in Plugins from `registered()` and marks them `internal` (`plugins.tsx:45-55`). The dialog hides internal rows until the user presses `ctrl+a` (`plugins.tsx:82-84`).
- The dialog lists the external Plugins from `list()`, one row for each item in the state list (`plugins.tsx:56-67`). The reconcile step builds that state list from the desired set, one item for each id (`context.tsx:477-488`).
- The title of a row is the id. When a package failed before the loader read an id, the title is the config entry text (`plugins.tsx:275-278`).
- The right column shows `inactive`, `failed`, and `local` (`plugins.tsx:306-316`). A loaded and enabled Plugin shows no status word.
- Enter on a TUI row toggles the Plugin for the session (`plugins.tsx:124-141`). The next reconcile applies the config again (`context.tsx:436-439`).

### How `-<id>` works

The reconcile step reads the config entries in sequence and builds the desired set (`context.tsx:307-341`):

1. It adds each built-in Plugin first, enabled (`context.tsx:330-333`).
2. It reads the config entries in this sequence: discovered local folders, then the TUI parts that the server reports, then `plugins` of `cli.json` (`context.tsx:307-326`).
3. A config entry that starts with `-` disables each Plugin in the desired set whose id matches (`context.tsx:338-341`).
4. A config entry that matches an id, or is `*`, or ends with `.*`, or starts with `opencode.`, enables the matching Plugins. The loader never resolves such a config entry as a package (`context.tsx:343-347`).

Step 3 sees only the Plugins that the desired set holds at that point. A `-<id>` config entry before the package config entry has no effect, because the loader adds the package later as enabled. The docs say "Entries are processed in order" (`services/site/src/docs/content/cli/plugins.mdx:28`).

This config disables our Plugin:

```json
{
  "plugins": ["@a1exk-dev/opencode-tui", "-<our id>"]
}
```

### Wildcards

`matches` has no special case for built-in ids (`context.tsx:666-668`):

```ts
function matches(selector: string, id: string) {
  return selector === "*" || selector === id || (selector.endsWith(".*") && id.startsWith(selector.slice(0, -1)))
}
```

`-acme.*` disables each Plugin whose id starts with `acme.`, built-in or third-party. The docs show `"-team.*"` as an example (`services/site/src/docs/content/cli/plugins.mdx:30-34`). A prefix wildcard matches only an id with a dot after the prefix. For example, `-acme.*` does not match the id `acme`.

## 3. Rules for an id

### Characters and namespaces

- The source checks only that the id is a non-empty string (`context.tsx:760-770`). It has no regex, no length limit, and no namespace rule. The type is `readonly id: string` (`packages/plugin/src/tui/plugin.ts:8`).
- The docs give no rule. The examples use dotted ids, for example `acme.cli` (`services/site/src/docs/content/build/plugins/cli.mdx:13-14`).
- These facts make some ids a bad choice:
  - An id that starts with `-` cannot be enabled by name, because each config entry with `-` disables.
  - The id is the prefix of the storage key `plugin.<id>.<key>` (`packages/tui/src/plugin/api.tsx:231-232`). A change of the id loses the stored data, for example the fold state of a Section.
  - A dotted id with a shared prefix lets a user disable a family of Plugins with one `-<prefix>.*` config entry.
- STILL UNCLEAR: no source says whether an id must match the npm package name. opencode-skills-autocomplete uses its package name, but the TUI loader does not compare the two.

### Uniqueness and collisions

- The desired set is a `Map` keyed by id (`context.tsx:331`, `:407-414`). When two packages declare one id, the later config entry replaces the earlier one. The earlier package gets no row in `/plugins`, no error, and no toast.
- An external Plugin with a built-in id replaces the built-in Plugin in the same way, because the built-in Plugins are in the same `Map` (`context.tsx:332-333`).
- The prefix `opencode.` is reserved in practice. A `plugins` config entry that starts with `opencode.` is always read as an id selector, never as a package (`context.tsx:344`).

### Built-in ids

The list of built-in Plugins is in `packages/tui/src/plugin/builtins.ts:17-35`.

| Id | Source at `v2.5.1` | Line at `v2.6.4` |
|---|---|---|
| `opencode.home.footer` | `packages/tui/src/feature-plugins/home/footer.tsx:108` | same |
| `opencode.prompt.footer` | `packages/tui/src/feature-plugins/prompt/footer.tsx:141` | `:154` |
| `opencode.btw` | `packages/tui/src/feature-plugins/prompt/btw.tsx:25` | `:26` |
| `opencode.sidebar.context` | `packages/tui/src/feature-plugins/sidebar/context.tsx:45` | `:58` |
| `opencode.sidebar.limit` | `packages/tui/src/feature-plugins/sidebar/limit.tsx:40` | same |
| `opencode.sidebar.mcp` | `packages/tui/src/feature-plugins/sidebar/mcp.tsx:96` | same |
| `opencode.sidebar.todo` | `packages/tui/src/feature-plugins/sidebar/todo.tsx:51` | same |
| `opencode.sidebar.footer` | `packages/tui/src/feature-plugins/sidebar/footer.tsx:117` | same |
| `opencode.notifications` | `packages/tui/src/feature-plugins/system/notifications.ts:35` | same |
| `opencode.plugins` | `packages/tui/src/feature-plugins/system/plugins.tsx:12` | same |
| `opencode.stats` | `packages/tui/src/feature-plugins/system/stats.tsx:183` | same |
| `opencode.merman` | `packages/merman/src/plugin.ts:6` | same |
| `opencode.latex` | `packages/latex/src/plugin.ts:6` | same |
| `opencode.storybook` (only with `OPENCODE_STORY`) | `packages/tui/src/feature-plugins/system/storybook/index.tsx:143` | `:145` |
| `opencode.diffs` | `packages/tui/src/feature-plugins/system/diff-viewer.tsx:1364` | `:1365` |

The built-in ids use 2 or 3 dotted parts. The sidebar Plugins share the prefix `opencode.sidebar.`, so `-opencode.sidebar.*` disables them all.

### The id of opencode-skills-autocomplete

`~/Projects/opencode-skills-autocomplete/src/tui.ts:253-255` sets `const id = "opencode-skills-autocomplete"`, the npm package name, with no dots. The code comment says that the id matches the package name, so that the id is the same for a file path and an npm install. The default export is `{ id, tui, setup }` (`src/tui.ts:271`). That Plugin targets opencode 1.x. Its `setup` throws a notice on opencode 2 (`src/tui.ts:257-269`).

## Scratch run

opencode v2.5.1 (`/usr/bin/opencode`), in tmux, with `OPENCODE_CLI_CONFIG_CONTENT` and 7 local folders, each with one `tui.js`. Each `setup` appended its id to a log file. The `plugins` config entries, in this sequence:

| Config entry | `tui.js` |
|---|---|
| `<scratch>/a` | `export default [ {id:"proto.a.sidebar"}, {id:"proto.a.status"} ]` |
| `<scratch>/b` | `export default {id:"proto.b.sidebar"}` and `export const status = {id:"proto.b.status"}` |
| `<scratch>/c`, then `-proto.c` | `export default {id:"proto.c"}` |
| `-proto.d`, then `<scratch>/d` | `export default {id:"proto.d"}` |
| `<scratch>/w`, then `-proto.w.*` | `export default {id:"proto.w.one"}` |
| `<scratch>/e`, then `<scratch>/f` | both `export default {id:"proto.dup"}` |

The `/plugins` dialog:

```text
TUI
┃ x /tmp/claude-1000/s/150803154096/scratchpad/proto/a                 failed, local
    proto.b.sidebar                                                            local
    proto.c                                                          inactive, local
    proto.d                                                                    local
    proto.dup                                                                  local
    proto.w.one                                                      inactive, local
```

The error of `a`: `Invalid V2 TUI plugin module: /tmp/claude-1000/s/150803154096/scratchpad/proto/a`.

The setup log:

```text
setup proto.b.sidebar
setup proto.d
setup proto.dup from f
```

The results:

- An array as the `default` export fails (verdict 1).
- A named export is ignored, and no row shows `proto.b.status` (verdict 1).
- `-proto.c` after the package disables the Plugin. `-proto.d` before the package has no effect (verdict 2b).
- `-proto.w.*` disables the third-party id `proto.w.one` (verdict 2c).
- Of 2 Plugins with the id `proto.dup`, only the later one (`f`) runs and shows (verdict 3a).

I did not run v2.6.4. The files `context.tsx`, `discovery.ts`, `plugins.tsx`, and `plugin.ts` are identical at the 2 tags. In `host.ts`, `v2.6.4` changes only the GUI entry, not the TUI entry.

## What this means for M3

- One package with `exports: { "./tui": "./dist/tui.js" }` has one TUI id. The sidebar and the Status line share it.
- A user can turn off the full Plugin with `-<our id>` after the package config entry. A user cannot turn off only the sidebar or only the Status line with a config entry. Options in the object form of the config entry can do that.
- The built-in ids and the docs examples use dotted ids. opencode-skills-autocomplete uses its package name. The id is also the prefix of the storage keys, so the id must not change after the first release.

## Sources

- opencode `v2.5.1`: https://github.com/anomalyco/opencode/tree/v2.5.1
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/context.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/discovery.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/builtins.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/api.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/feature-plugins/system/plugins.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/plugin/src/host.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/plugin/src/tui/plugin.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/services/site/src/docs/content/cli/plugins.mdx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/services/site/src/docs/content/build/plugins/index.mdx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/services/site/src/docs/content/build/plugins/cli.mdx
- opencode `v2.6.4`: https://github.com/anomalyco/opencode/tree/v2.6.4
  - https://github.com/anomalyco/opencode/blob/v2.6.4/packages/plugin/src/host.ts
- opencode-skills-autocomplete: `~/Projects/opencode-skills-autocomplete/src/tui.ts` at commit `5c917fb`.
