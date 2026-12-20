# Armed state of the interrupt key in opencode 2: a Plugin can follow it

Question: can the Status line show `esc again to interrupt` after the first press of the interrupt key? Ticket: [Can the Status line show the armed state of the interrupt key?](https://github.com/a1exk-dev/opencode-tui/issues/47).

Each citation gives `path:line` at tag `v2.6.6`, relative to the root of the repo `anomalyco/opencode`, except where the text names another source. The cited opencode files are identical at `v2.6.4` and `v2.6.6`. The keymap library is `@opentui/keymap@0.9.18`, the version that `v2.6.6` pins (`package.json:55`). Citations of that library give `src/index.js:line` in its npm package.

This document does not repeat these facts:

- `context.keymap.layer`, the `id` and `bind` fields, user keys in `cli.json`, and modes. See `docs/research/opencode-2-tui-input-settings.md` on the branch `research/opencode-2-tui-input-settings`.
- The `prompt.footer` slot, its `replace` claim, and its slot input. See `docs/research/opencode-2-tui-layout.md` on the branch `research/opencode-2-tui-layout`.

## Verdicts

| # | Question | Verdict | Key source |
|---|---|---|---|
| 0 | Can the Status line show the armed state? | POSSIBLE, with a shadow command. The Plugin keeps its own copy of the armed state. The copy agrees with the host in all cases except one: the prompt has no focus. | Sections 1 to 4 |
| 1 | Can a keymap layer of the Plugin see each press of the interrupt key, and can the host still interrupt? | POSSIBLE. The Plugin registers a command with the host id `session.interrupt`, `bind: false`, and a `run` that returns `false`. The host binding runs the Plugin command first and then the host command. | `@opentui/keymap src/index.js:2143-2151`, `packages/plugin/src/tui/context.ts:436-437` |
| 2 | Does the Plugin layer run before the host prompt layer, in the session route with the prompt focused? | Only with `priority: 1` or more. With the default priority 0, the host prompt layer comes first and the Plugin command never runs. The scratch run confirmed the two results. | `@opentui/keymap src/index.js:3764-3767`, `:3877` |
| 3 | Does the method follow a user change of the `session.interrupt` key? | POSSIBLE, with no extra code. The Plugin binds no key. The host binding uses the user key, and the host binding runs the Plugin command. The scratch run confirmed this with `f6`. | `packages/tui/src/context/keymap.tsx:278`, `packages/tui/src/component/prompt/index.tsx:749-759` |
| 4 | Is there another way to read the armed state? | NOT POSSIBLE in general. The armed state is a local store field of the prompt. No event, no command state, and no API returns the armed state. One partial signal: `showDetails` is `false` while the host is armed, but only on a terminal narrower than 80 columns. | `prompt/index.tsx:384-396`, `:1802` |

## 1. How the host arms the interrupt key

- The default key of `session.interrupt` is `escape` (`packages/tui/src/config/keybind.ts:130`).
- The prompt keeps the count of presses in `store.interrupt` (`packages/tui/src/component/prompt/index.tsx:384-396`). The store is local to the `Prompt` component.
- The command `session.interrupt` is enabled only while the session status is `running` (`prompt/index.tsx:595-600`, status at `:244`).
- Each press adds 1 to the count and starts a timer that sets the count to 0 after 5 seconds. At a count of 2, the host interrupts the session and sets the count to 0 (`prompt/index.tsx:611-622`).
- The `run` of the host command returns before the count changes in these cases (`prompt/index.tsx:601-609`):
  - The autocomplete list is visible.
  - The prompt input has no focus.
  - The prompt is in shell mode. The host then goes back to normal mode.
  - The prompt has no session ID.
- When the session status changes from `running`, an effect sets the count to 0 (`prompt/index.tsx:397-407`).
- The footer shows `esc again to interrupt` in the warning color while the count is more than 0 (`prompt/index.tsx:2131-2132`, component at `:138-175`).
- The host registers the command in a layer with `mode: "global"` (`prompt/index.tsx:736-740`). The host registers the key in a second layer, in the base mode, with priority 0 (`prompt/index.tsx:749-762`). That layer gets the key from `cli.json` through `bindings: ["session.interrupt"]` (`packages/tui/src/context/keymap.tsx:278`).

## 2. The shadow command

### How dispatch reaches the Plugin

- A layer command can return `false`. The type says "Return false to continue" (`packages/plugin/src/tui/context.ts:436-437`). The docs say the same (`services/site/src/docs/content/build/plugins/cli.mdx:329`).
- When a binding names a command, the keymap gets the chain of all active commands with that name. The keymap runs each command in the chain until one command does not return `false` (`@opentui/keymap src/index.js:2143-2151`). A `false` result has the status `rejected` (`src/index.js:2061-2066`).
- The keymap builds the chain from the active layers in their sorted sequence (`src/index.js:935-958`, `:960-966`). Two commands with one name are an error only inside one layer (`src/index.js:1705`). Across layers, two commands with one name are a chain by design.
- The host itself uses this pattern. The mini footer registers a second `session.interrupt` command that returns `false` when it does not handle the press (`packages/tui/src/mini/footer.prompt.tsx:1177-1185`).
- A named Plugin command with `bind: false` adds no binding (`packages/tui/src/context/keymap.tsx:272`). Thus the Plugin does not change which key fires or when the key fires. The Plugin command runs only when the host binding fires.

### Layer sequence

- The keymap sorts the layers by priority, higher first. For equal priority, the layer with the higher order comes first (`@opentui/keymap src/index.js:3764-3767`).
- A layer gets its order once, when its slot is made (`src/index.js:3877`, `:4202`). `useBindings` makes the slot when the component sets up the layer (`@opentui/keymap src/solid/index.js:69-71`).
- The Plugin runs `setup` before the session route mounts its `Prompt`. Thus at priority 0, the host prompt layer has the higher order and comes first. The host command does not return `false`, so the chain stops before the Plugin command.
- A Plugin hot reload makes a new Plugin layer with a higher order. Thus the result at priority 0 also depends on the time of the last reload. `priority: 1` puts the Plugin layer first in all cases.
- The Plugin layer has no bindings. Thus `priority: 1` changes no key, also not the host layer with priority 1 for `prompt.queue` (`prompt/index.tsx:743-747`).

### Example

```tsx
context.keymap.layer(() => ({
  mode: "global",
  priority: 1,
  commands: [
    {
      id: "session.interrupt",
      title: "Interrupt session",
      bind: false,
      run: () => {
        armed.press() // the Plugin copy of the count and the 5-second timer
        return false // the host command runs next
      },
    },
  ],
}))
```

Use `mode: "global"`, as the host command layer does. Then the Plugin command also runs when the server sends `tui.command.execute` with `session.interrupt`. The host dispatches that event through the same keymap (`packages/tui/src/app.tsx:1405-1408`).

## 3. Where the Plugin copy and the host can disagree

The Plugin command runs before the host command. Thus the Plugin cannot read the result of the host command. The Plugin must apply the same rules as the host.

| Case | Does the host binding fire? | Does the Plugin copy agree? | Source |
|---|---|---|---|
| Session not `running` | Yes, but the host command is disabled | Yes, if the Plugin also counts only while `data.session.status(sessionID)` is `running` | `prompt/index.tsx:244`, `:599` |
| Autocomplete list visible | No. The autocomplete pushes the `autocomplete` mode, so the base-mode binding layer stops | Yes | `prompt/autocomplete.tsx:131-135`, `:825-828` |
| Shell mode, key `escape` | No. A priority-1 layer on the input takes `escape` first | Yes | `prompt/index.tsx:1147-1153` |
| Shell mode, other user key | Yes, and the host command leaves shell mode with no count change | Yes, if the Plugin does not count while the slot input `mode` is `"shell"` | `prompt/index.tsx:605-608`, `:1799-1803` |
| Dialog open | No. A dialog pushes the `modal` mode | Yes | `packages/tui/src/ui/dialog.tsx:431` |
| Narrow sidebar overlay open | No. A priority-10 layer takes `escape` and closes the sidebar | Yes | `routes/session/index.tsx:316-320` |
| Prompt input has no focus, for example a focused panel | Yes, and the host command returns with no count change | No. The Plugin counts the press | `prompt/index.tsx:602` |
| Session status leaves `running` | – | Yes, if the Plugin resets its count on the same change | `prompt/index.tsx:397-407` |

The case "Prompt input has no focus" is the only gap from the source. The Plugin API has no read of the prompt focus.

## 4. Other ways to read the armed state

- `context.keymap.commands()`, `pending()`, and `active()` give commands and keys, not command state (`packages/plugin/src/tui/context.ts:476-485`).
- The server event `tui.command.execute` can carry `session.interrupt` (`packages/schema/src/tui-event.ts:13-37`). The event only starts the command. It does not report the armed state.
- The API call `session.interrupt` runs only after the second press (`prompt/index.tsx:438-440`).
- The slot input `showDetails` is `store.interrupt === 0 || dimensions().width >= 80` (`prompt/index.tsx:1799-1803`). On a terminal narrower than 80 columns, `showDetails` is `false` exactly while the host is armed. On a wider terminal, `showDetails` is always `true`. The scratch run confirmed this at 70 columns.

## Scratch run

I ran the test fixture of opencode `v2.6.6` with `bun test` in `packages/tui`. The fixture mounts the full TUI with a mock server and a session with the status `running`. This method is the same as the host test `packages/tui/test/session-interrupt-rearm.test.tsx`. A scratch Plugin registered the shadow command and logged each run. A second variant registered an inline command with `bind: "escape"` that returns `false`.

| Case | Plugin runs after 2 presses | Host armed after press 1 | Host interrupts after press 2 |
|---|---|---|---|
| Shadow command, priority 0 | none | yes | yes |
| Shadow command, priority 1 | 2 | yes | yes |
| Shadow command, priority 1, `"keybinds": { "session.interrupt": "f6" }`, 2 presses of `f6` | 2 | yes | yes |
| Same config, 1 press of `escape` | none | no | – |
| Inline `bind: "escape"`, priority 0 | none | yes | yes |
| Inline `bind: "escape"`, priority 1 | 2 | yes | yes |
| 70 columns, shadow command, priority 1 | – | yes, `showDetails` changed from `true` to `false` | – |

`context.keymap.shortcuts("session.interrupt")` returned `["escape"]` with the default key and `["f6"]` with the user key.

The inline command also works at priority 1. But the inline command needs the key string, and the Plugin must read the key from `shortcuts()` and give it to `bind`. The shortcut strings are display strings, for example `↑` for `up` (`packages/tui/src/context/keymap.tsx:519-530`). Thus the shadow command is the better method.

I did not run the installed opencode v2.5.1. The files `context/keymap.tsx`, `plugin/api.tsx`, and `plugin/src/tui/context.ts` are identical at `v2.5.1` and `v2.6.6`. `v2.5.1` pins `@opentui/keymap@0.9.13`. That version has the same layer sort and the same command chain (`src/index.js:3764-3767`, `:2143-2151`).

## Still unclear

- Prompt focus: I found no Plugin API that tells whether the prompt input has focus. A prototype can test `context.renderer.currentFocusedRenderable` as a check.
- Command discovery: the shadow command is now the first `session.interrupt` entry in `context.keymap.commands()` (`@opentui/keymap src/index.js:952-955`). I did not check the keybind help views for a changed title or group. The Plugin can copy the host title "Interrupt session" and the group "Session".
- Upstream intent: the docs describe `return false` for layer commands, but no doc or test shows a Plugin command with a host command id. A later opencode release can change this.

## What this means for M3

- Draw the armed text in the Status line from a Plugin copy of the count. Register the shadow command with `id: "session.interrupt"`, `bind: false`, `mode: "global"`, and `priority: 1`, and return `false` from `run`.
- Copy the host rules: count only while the session is `running` and the slot input `mode` is not `"shell"`, reset 5 seconds after each press, reset at a count of 2, and reset when the status leaves `running`.
- Accept the one gap: a press while the prompt has no focus arms the Status line, but not the host.

## Sources

- opencode `v2.6.6`: https://github.com/anomalyco/opencode/tree/v2.6.6
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/component/prompt/index.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/component/prompt/autocomplete.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/context/keymap.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/plugin/api.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/plugin/src/tui/context.ts
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/mini/footer.prompt.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/routes/session/index.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/ui/dialog.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/app.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/config/keybind.ts
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/schema/src/tui-event.ts
  - https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/test/session-interrupt-rearm.test.tsx
  - https://github.com/anomalyco/opencode/blob/v2.6.6/services/site/src/docs/content/build/plugins/cli.mdx
- `@opentui/keymap@0.9.18` from npm: `src/index.js`, `src/solid/index.js`. `@opentui/keymap@0.9.13` from npm: `src/index.js`.
