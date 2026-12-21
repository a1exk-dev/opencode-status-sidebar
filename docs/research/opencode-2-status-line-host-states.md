# Host states under the Status line in opencode 2: what a Plugin can see

Question: how can the Status line see the `/btw` state, the worktree states, and the input focus, and can the Plugin turn off `opencode.prompt.footer`? Ticket: [How can the Status line see the /btw, worktree, and input focus states, and turn off the opencode footer Plugin?](https://github.com/a1exk-dev/opencode-tui/issues/63).

Each citation gives `path:line` at tag `v2.5.1`, relative to the root of the repo `anomalyco/opencode`. The newest tag is `v2.6.7`. The section "Changes after v2.5.1" gives each cited file that changes up to `v2.6.7`.

The prototype on the branch `prototype/status-line-host-footer` (commit `444ab05`, file `src/plugins/status-line/PROTOTYPE-host-footer.tsx`) makes 2 claims:

- A `replace` claim on `prompt.footer.status` while the session status is not `running`. The claim draws `ctrl+p commands`, or `esc exit shell mode` in shell mode.
- An `append` claim on `prompt.footer`. The claim draws the counts of scripts, subagents, and shells, then the speed stats.

This document does not repeat these facts:

- The `-<id>` config entry, its position rule, and wildcards. See `docs/research/opencode-2-plugin-ids.md` on the branch `research/opencode-2-plugin-ids`.
- The shadow command (a Plugin command with a host command id that returns `false`). See `docs/research/opencode-2-interrupt-armed-state.md` on the branch `research/opencode-2-interrupt-armed-state`.

## Verdicts

| # | Question | Verdict | Key source |
|---|---|---|---|
| 1 | Can the Plugin see that a `/btw` answer is pending, or keep the `/btw` claim? | NOT POSSIBLE with the `replace` claim. The pending count is a local signal of `opencode.btw`. A `replace` claim removes each claim inside the boundary, and no claim mode changes that. Fallback: do not `replace` `prompt.footer.status`. An `append` claim keeps the `/btw` spinner. The scratch run confirmed the 2 results. | `packages/tui/src/feature-plugins/prompt/btw.tsx:27-41`, `packages/plugin/src/tui/context.ts:215-219` |
| 2 | Can the Plugin see `Creating worktree...` and `(new worktree)`? | NOT POSSIBLE. The 2 states are local signals of the `Prompt` component. No server event starts with a worktree move. Fallback: release the `replace` claim while the slot input `sessionID` is `undefined`. That covers `(new worktree)` and the home-route progress, but not a move from an open session. | `packages/tui/src/component/prompt/move.tsx:20-23`, `:134-135`, `packages/tui/src/component/prompt/index.tsx:2128-2144` |
| 3 | Can the Plugin read the input owner, to dim `ctrl+p commands`? | POSSIBLE, with a probe layer. In the claim render, the Plugin registers a keymap layer with one probe command. The layer inherits the interactivity of the host subtree. `context.keymap.commands()` lists the probe command only while the session owns the input. The scratch run confirmed this. | `packages/tui/src/plugin/api.tsx:210-221`, `packages/tui/src/context/keymap.tsx:224-237`, `:378-385` |
| 4 | Can the Plugin turn off `opencode.prompt.footer`? | NOT POSSIBLE from the Plugin. The Plugin API has no call to turn off a Plugin. The user adds `"-opencode.prompt.footer"` to `plugins` in `cli.json`. The scratch run confirmed this config entry. | `packages/plugin/src/tui/context.ts:552-573`, `packages/tui/src/plugin/context.tsx:330-341` |

## 1. The `/btw` answer

### How `/btw` claims the slot

- `opencode.btw` keeps the count of pending answers in a local signal: `const [pending, setPending] = createSignal(0)` (`packages/tui/src/feature-plugins/prompt/btw.tsx:27`).
- `opencode.btw` adds an `append` claim on `prompt.footer.status`. The claim draws the `/btw` spinner while `pending() > 0` (`btw.tsx:29-41`).
- The command `session.aside` (slash name `btw`) adds 1 to the count, calls `context.client.session.generate`, and subtracts 1 in `finally` (`btw.tsx:52-79`).

### Why the `replace` claim removes the spinner

- The API doc says: a `replace` claim suppresses "the original content and every claim inside the boundary" (`packages/plugin/src/tui/context.ts:215-219`).
- The `Slot` component draws only the `replace` claim when one exists. The `prepend` and `append` claims are in the fallback branch (`packages/tui/src/plugin/render.tsx:99-111`).
- Thus no claim order and no claim mode keeps the `/btw` claim under a `replace` claim on the same path. A `replace` claim on the ancestor `prompt.footer` also removes the `/btw` claim, because "an ancestor replacement beats a descendant one" (`context.ts:219`).

### Other ways to read the pending state

| Method | Result | Source |
|---|---|---|
| A data store | None. The Plugin API has no `/btw` store. `pending` is local to the `setup` of `opencode.btw`. | `btw.tsx:27`, `context.ts:64-145` |
| A shadow command on `session.aside` | Shows the start only. When the user types `/btw` with no question, the host opens a dialog, and the Plugin does not see the answer of the dialog. The Plugin also does not see the end. | `btw.tsx:65-67` |
| The event `session.usage.recorded` with `source: "generate"` | Shows the end of a successful answer only. A failed answer sends no event. Each other caller of `session.generate` sends the same event. | `packages/core/src/session/generate.ts:148`, `packages/schema/src/session-event.ts:160-169` |
| A wrapper around `context.client.session.generate` | Works in theory, because `opencode.btw` reads that property at call time. It changes a shared host object, so it is a hack, not a method. | `btw.tsx:69-70`, `packages/tui/src/plugin/api.tsx:184` |

### Fallback

Use an `append` claim on `prompt.footer.status`, not a `replace` claim. Then opencode draws its own left side in each state, and the `/btw` spinner stays. The scratch run showed this footer row while a `/btw` answer was pending:

```text
/tmp/opencode/packages/tui:panel        ⋯ /btw  HINT:on  shift+tab agents  ctrl+p commands
```

`HINT:on` is the probe claim. The cost: while the session is idle, opencode also draws the location label (`directory:branch`) before the key hint (`index.tsx:2145-2163`). A second fallback: draw the key hint in the `append` claim on `prompt.footer`, on the right side. The built-in footer draws `ctrl+p commands` in that place (`packages/tui/src/feature-plugins/prompt/footer.tsx:116-126`).

## 2. The worktree states

### How opencode draws the 2 states

The `prompt.footer.status` slot holds a `Switch` with 4 branches (`packages/tui/src/component/prompt/index.tsx:2110-2164`):

1. `status() === "running"`: the spinner and the interrupt text (`:2111-2127`).
2. `move.progress()`: the spinner with `Creating worktree`, `Creating session`, or `Submitting prompt` and 1 to 3 dots (`:2128-2137`).
3. `move.pendingNew()`: `(new worktree)` (`:2138-2144`).
4. Else: the location label (`:2145-2163`).

### Where the states live

- `usePromptMove` keeps `progress` and `destination` in local signals (`packages/tui/src/component/prompt/move.tsx:20-23`). `pendingNew` is `destination()?.type === "new"` (`move.tsx:135`).
- `(new worktree)` shows only with no session. The dialog keeps a "new" selection only when `input.sessionID()` is `undefined` (`move.tsx:92-96`). The selection stays until the submit (`index.tsx:1382-1387`, `:1574`).
- `Creating worktree` starts in `create` (`move.tsx:30-33`). There are 2 paths:
  - From the home route, at the submit of the first prompt (`index.tsx:1383`, `move.tsx:137-144`).
  - From an open session, after the user selects "new" in `/worktrees` (`move.tsx:103-113`). opencode then goes to the home route (`move.tsx:112`).

### Why the Plugin cannot see the states

- The Plugin API has no worktree store (`context.ts:64-145`).
- The server sends no event when a worktree move starts. The only publisher of `worktree.updated` is `vcs.init` (`packages/server/src/handlers/vcs.ts:51`). `worktree.ready` and `worktree.failed` have a schema (`packages/schema/src/worktree-event.ts:7-21`), but no code in `packages/core` or `packages/server` sends them.
- A shadow command on `session.move` shows only that the dialog opened, not the selection (`index.tsx:713-721`).

### Fallback

Release the `replace` claim while the slot input `sessionID` is `undefined` (`index.tsx:1786-1790`). Then opencode draws `(new worktree)` and the home-route progress. The gap: a move from an open session shows the key hint, not `Creating worktree...`, for the time of the server call. The fallback of question 1 (an `append` claim) closes this gap too.

## 3. The input focus

### How opencode dims the key hints

- `session-frame.tsx` wraps the session in `<InteractivityProvider enabled={activePane() === "session" && !fullscreen()}>` (`packages/tui/src/component/session-frame.tsx:305`). The panel host has its own provider (`packages/tui/src/component/panel-host.tsx:60`).
- The provider is a Solid context. A nested provider can only turn interactivity off (`packages/tui/src/context/interactivity.tsx:6-15`).
- The built-in footer reads `useInteractivity()`. While the value is `false`, the footer draws the hints in `theme.text.action.primary.disabled` with `TextAttributes.DIM` (`footer.tsx:51-52`, `:105-126`).
- A dialog does not change the provider. Thus the hints do not dim while a dialog is open.

The Plugin cannot import `useInteractivity`, because the module is internal to `packages/tui`.

### The probe layer

- `Slot` renders each claim inside the host subtree (`render.tsx:89-93`). Thus the owner of a claim render is below the `InteractivityProvider` of the session.
- `context.keymap.layer` makes its root with the owner of the caller (`packages/tui/src/plugin/api.tsx:210-221`).
- `Keymap.createLayer` reads `useInteractivity()` and sets `enabled: false` on the layer while the value is `false` (`packages/tui/src/context/keymap.tsx:224-237`).
- `context.keymap.commands()` returns the commands with the visibility `reachable` (`keymap.tsx:378-385`). A command of a disabled layer is not reachable.

The method, inside the render of the claim:

```tsx
render: (input) => {
  context.keymap.layer(() => ({
    mode: "global",
    commands: [{ id: "<our id>.input-owner", title: "Input owner probe", bind: false, run: () => {} }],
  }))
  const interactive = createMemo(() =>
    context.keymap.commands().some((command) => command.id === "<our id>.input-owner"),
  )
  // Draw ctrl+p commands in theme.text.action.primary.disabled with TextAttributes.DIM while !interactive().
}
```

- Use `mode: "global"`. Then a dialog does not change the probe, the same as the built-in footer.
- `bind: false` adds no key.
- On the home route, no provider exists, so the probe is always on. The built-in footer behaves the same.

Risk: the probe command is a reachable command. Thus the probe command can show in command discovery views. I did not check the palette, because the command has no `palette: true`.

## 4. The built-in footer Plugin

### The Plugin cannot turn off another Plugin

- `Plugin.Context` has no call to list, turn on, or turn off a Plugin (`packages/plugin/src/tui/context.ts:552-573`).
- The host has `activate` and `deactivate` (`packages/tui/src/plugin/context.tsx:75-76`, `:629-632`). Only host code can reach them through the internal `usePlugin` of `packages/tui/src/plugin/context.tsx`. `opencode.btw` uses that internal hook (`btw.tsx:10`, `:48`). The `usePlugin` of `@opencode/plugin/tui` returns `Plugin.Context` only (`packages/plugin/src/tui/solid.ts:16-20`).
- A `replace` claim on `prompt.footer` removes the claim of `opencode.prompt.footer`. It also removes the host `prompt.footer.status` and `prompt.footer.file` slots, with the spinner, `/btw`, and the worktree states. Thus this method is worse than the problem.
- A Plugin with the id `opencode.prompt.footer` replaces the built-in Plugin (see the plugin-ids research, verdict 3a). The Plugin has one id, so this method is not acceptable.

### The config entry for the README

The reconcile step adds each built-in Plugin first. A config entry that starts with `-` then turns off each matching id (`context.tsx:330-341`). Thus the position of `"-opencode.prompt.footer"` in `plugins` has no effect for a built-in id.

```json
{
  "plugins": ["@a1exk-dev/opencode-tui", "-opencode.prompt.footer"]
}
```

`"-opencode.prompt.footer"` removes the full right side of the footer row: the counts, the goal, the context usage, the cost, and the hints (`footer.tsx:65-137`). It does not remove the host left side.

A smaller config: `"prompt": { "hints": false }` hides only `shift+tab agents` and `ctrl+p commands` (`footer.tsx:55`, `packages/tui/src/config/index.tsx:151-152`).

## Scratch run

I ran the test fixture of opencode `v2.5.1` with `bun test` in `packages/tui`. The test copied `createSessionFixture` from `packages/tui/test/session-panel.test.tsx`. That fixture mounts the full TUI with a mock server, at 160 columns. A scratch Plugin added a claim on `prompt.footer.status` that drew `HINT:on` or `HINT:off` from the probe layer. The mock server did not answer `/api/session/<id>/generate`, so the `/btw` answer stayed pending.

| Case | `replace` claim | `append` claim |
|---|---|---|
| Idle, prompt focused | `HINT:on`, no location label | location label, then `HINT:on` |
| Diff panel focused (`F6`) | `HINT:off`, host hints dimmed | `HINT:off`, host hints dimmed |
| Focus back on the prompt (`ctrl+x ←`) | `HINT:on` | `HINT:on` |
| `/btw why` pending | `HINT:on`, no `/btw` spinner | `⋯ /btw`, then `HINT:on` |

| `plugins` in the config | Host `ctrl+p commands` visible |
|---|---|
| `[]` | yes |
| `["-opencode.prompt.footer"]` | no |

The `/btw` tests ended with a timeout at dispose, because the generate request never ended. The logged frames came before the timeout. I did not run the worktree states, because the mock server has no worktree API.

## Changes after v2.5.1

I compared each cited file between `v2.5.1` and `v2.6.7`.

- No change: `packages/plugin/src/tui/context.ts`, `packages/tui/src/plugin/api.tsx`, `render.tsx`, `context.tsx`, `packages/tui/src/context/keymap.tsx`, `interactivity.tsx`, `packages/tui/src/component/prompt/move.tsx`, `packages/schema/src/worktree-event.ts`.
- `packages/tui/src/component/prompt/index.tsx` changes in `v2.6.0` (stash, shell mode, sign-in). The footer row moves by 13 lines: `prompt.footer` is at `:2112`, `move.progress()` at `:2141`, `move.pendingNew()` at `:2151`, `footerInput` at `:1799`. The logic of the footer row does not change.
- `packages/tui/src/feature-plugins/prompt/btw.tsx` changes in `v2.6.0` (one import). The claim is at `:30-42` and the signal at `:28`.
- `packages/tui/src/feature-plugins/prompt/footer.tsx` changes in `v2.6.0`. It adds image and video counts, a cache percent, and a subagent cost. `useInteractivity()` is at `:62`, the id at `:154`. The prototype copy of `busyCounts` does not count images and videos.
- `packages/tui/src/component/session-frame.tsx` changes one import. The provider is at `:306`.
- `packages/core/src/session/generate.ts` is rewritten in `v2.6.0`. The `session.usage.recorded` event with `source: "generate"` is at `:106`.

## Still unclear

- Command discovery: I did not check if the probe command shows in a keybind help view or in `/plugins`.
- Upstream intent: no doc says that a Plugin layer in a claim render inherits the interactivity of the host. A later release can change this.
- Session tabs: each session tab mounts its own footer row (`render.tsx:59-61`). I did not test the probe with 2 tabs.

## What this means for the Status line

- Do not use a `replace` claim on `prompt.footer.status`. Use an `append` claim, or put the key hint in the `append` claim on `prompt.footer`. Then opencode draws the spinner, `/btw`, and the 2 worktree states, and the Plugin needs no copy of these states.
- Dim `ctrl+p commands` with the probe layer.
- Tell the user in the README to add `"-opencode.prompt.footer"` to `plugins` in `cli.json`.

## Sources

- opencode `v2.5.1`: https://github.com/anomalyco/opencode/tree/v2.5.1
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/component/prompt/index.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/component/prompt/move.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/feature-plugins/prompt/btw.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/feature-plugins/prompt/footer.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/api.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/render.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/context.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/context/keymap.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/context/interactivity.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/component/session-frame.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/component/panel-host.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/config/index.tsx
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/plugin/src/tui/context.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/plugin/src/tui/solid.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/generate.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/schema/src/session-event.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/schema/src/worktree-event.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/server/src/handlers/vcs.ts
  - https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/test/session-panel.test.tsx
- opencode `v2.6.7`: https://github.com/anomalyco/opencode/tree/v2.6.7
- The prototype: branch `prototype/status-line-host-footer`, commit `444ab05`, `src/plugins/status-line/PROTOTYPE-host-footer.tsx`.
