# Can an opencode 2 TUI Plugin draw items in the prompt bar, to the right of the model?

This document answers the issue "Can a Plugin draw items in the prompt bar, to the right of the model?" (https://github.com/a1exk-dev/opencode-tui/issues/48). I read the opencode source on 2026-12-21:

- Primary source: tag `v2.6.6`, the release that the issue names.
- I also compared tag `v2.5.1` (the opencode version on the development machine), tags `v2.6.4`, `v2.6.5`, `v2.6.7` (released on 2026-12-20), and the default branch `dev` at commit `e77e773daa`.

Each citation gives `path:line` at tag `v2.6.6`, relative to the repo root of `anomalyco/opencode`, unless the text names another tag. The file `docs/research/opencode-2-tui-layout.md` on the branch `research/opencode-2-tui-layout` gives the 10 slots (its section 5) and the `prompt.footer` slots (its section 4). This document does not repeat them.

## Terms

- The prompt bar is the row inside the prompt box, below the input. It shows the agent, the model, the provider, and more items (`packages/tui/src/component/prompt/index.tsx:2067-2082`).
- The prompt footer row is the row below the prompt box. It mounts the slot `prompt.footer` (`prompt/index.tsx:2111-2112`).
- Between the two rows, the host draws one border row with `▀` characters (`prompt/index.tsx:2085-2110`).

## Verdicts

| # | Question | Verdict | Main evidence |
|---|---|---|---|
| 1 | Does a slot or another Plugin API put content in the prompt bar? | NOT POSSIBLE with a slot, in all tags from `v2.5.1` to `v2.6.7` and on `dev`. | The `SlotMap` is unchanged (`packages/plugin/src/tui/context.ts:196-207`). The host draws the prompt bar with `PromptMetadataRow`, which has no `<Slot>` (`packages/tui/src/component/prompt/metadata.tsx:8-116`). |
| 2 | Can a Plugin draw there with another method? | POSSIBLE, as an overlay. Minimum version: `v2.5.1` (tested). | A box with `position="absolute" top={-2} right={2}` in an `append: "prompt.footer"` claim draws on the right of the prompt bar. A scratch run on `v2.5.1` confirmed it on the home screen and the session screen. |
| 3 | Does a known Plugin draw there? | Yes, 2 third-party Plugins. No built-in Plugin. | `oc-tps` and the `statusline` Plugin in `cogikyo/dotfiles` use the overlay. See section 3. |
| 4 | Slot input, width, and narrow rows | Input: the `prompt.footer` input. Width: no width from the host. Narrow row: the overlay covers the model text. | Section 4. |
| 5 | Home screen and session screen | The two screens. | The two screens use the same `Prompt` component (`packages/tui/src/routes/home.tsx:105`, `packages/tui/src/routes/session/index.tsx:2002`). |
| 6 | Does the Plugin still need `replace` on `prompt.footer`? | No. An `append` claim is sufficient for the overlay. | Section 5. |

## 1. What is to the right of the model: host items, not a slot

`PromptMetadataRow` (`packages/tui/src/component/prompt/metadata.tsx:8-116`) draws all items of the prompt bar. The host gives each item as a prop from `prompt/index.tsx:2068-2081`:

| Item | Example | Condition | Source |
|---|---|---|---|
| Agent | `Build` | Always in normal mode. `Shell` in shell mode. | `metadata.tsx:56-58` |
| `auto` | `auto` | The permission mode is `autoaccept`. | `metadata.tsx:59-61`, `prompt/index.tsx:2071` |
| Model and provider | `Qwen4 35B-A3B Q4 llama-server` | Normal mode. The provider goes away first when the row is too narrow. | `metadata.tsx:62-82`, `:145-149` |
| Variant | `· high` | The selected model has a variant (for example a reasoning effort). Bold, in the warning color. | `metadata.tsx:83-98`, `prompt/index.tsx:1751` |
| Usage limit | `$3.20 left` or `Limit reached` | Only for a model that OpenCode Console serves, and only when the limit is low. | `metadata.tsx:99-110`, `packages/tui/src/component/usage.tsx:70-76`, `prompt/index.tsx:1762-1775` |

The Operator saw a status item to the right of the model. Three sources can draw such an item:

1. The variant label, for example `· high`. The development machine shows it with the local model (scratch run on `v2.5.1`). This is the most probable source.
2. The usage limit label of OpenCode Console.
3. A third-party Plugin with the overlay of section 2, for example `oc-tps`. The development machine has no third-party Plugin in `~/.config/opencode/cli.json`. Thus this source is possible only on another machine or in a screenshot.

The variant and the usage limit are host items. A Plugin cannot add an item to `PromptMetadataRow`. A Plugin can only change the selected variant with `context.ui.model.variant.set` (`packages/plugin/src/tui/context.ts:535-544`).

## 2. The overlay method

### 2.1 How it works

- `Slot` renders each claim in a fragment, with no wrapper box (`packages/tui/src/plugin/render.tsx:89-115`). `PluginBoundary` is an `ErrorBoundary` and adds no box (`packages/tui/src/plugin/api.tsx:464-483`).
- Thus the box of an `append: "prompt.footer"` claim is a direct child of the prompt footer row (`prompt/index.tsx:2111`).
- A box with `position="absolute"` takes its position from that row. `top={-2}` moves the box 2 rows up: past the border row, into the prompt bar. `right={2}` puts it 2 columns from the right edge. `bottom={2}` with `height={1}` gives the same row.

```tsx
context.ui.slot({
  append: "prompt.footer",
  render: (input) => (
    <Show when={input.mode === "normal"}>
      <box position="absolute" top={-2} right={2} height={1}>
        <text>{status()}</text>
      </box>
    </Show>
  ),
})
```

### 2.2 Scratch run

I loaded a probe Plugin from `.opencode/plugins/probe/tui.tsx` in a scratch project, with opencode `v2.5.1` in `tmux`. The probe claimed `append: "prompt.footer"` two times: one overlay box with `top={-2} right={2}` and one plain `<text>`.

Home screen, 140 columns:

```text
┃  Build · Qwen4 35B-A3B Q4 llama-server (K12) · high         PROBE-RIGHT
╹▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
/…/scratchpad/run:master    shift+tab agents  ctrl+p commands  PROBE-FOOTER
```

Session screen, 140 columns, after the shell command `!echo hi`: the same prompt bar and the same `PROBE-RIGHT` position.

Narrow terminals, home screen:

```text
70 columns:  ┃  Build · Qwen4 35B-A3B Q4 llama-server (K12) · highPROBE-RIGHT
64 columns:  ┃  Build · Qwen4 35B-A3B Q4 llama-server (K12) PROBE-RIGHT
46 columns:  ┃  Build · Qwen4 35B-A3B Q4 ·PROBE-RIGHT
```

At 64 columns the overlay covers the variant `· high`. At 46 columns the overlay covers the variant and a part of the model text.

### 2.3 Versions

- `v2.5.1` has the same layout: the prompt bar at `prompt/index.tsx:2054`, the prompt footer row at `:2098`.
- From `v2.5.1` to `v2.6.6`, `metadata.tsx` changes in one line only. `render.tsx`, `api.tsx`, and `packages/plugin/src/tui/context.ts` do not change.
- From `v2.6.6` to `dev` (`e77e773daa`), `packages/tui/src/component/prompt/`, `packages/tui/src/plugin/`, and `packages/plugin/src/tui/` do not change.
- `dev` also has a Rust port of the Plugin host. Its slot list has the same 10 slots (`packages/cli-rs/crates/plugin/src/slot.rs:7-15` at `e77e773daa`). Whether that port supports `position="absolute"` is UNCLEAR.
- I tested only `v2.5.1`, because that is the installed version. For `v2.6.6` the result comes from the unchanged source, not from a run.

### 2.4 Limits

- The overlay is not a documented API. The docs of `SlotMap` say that the slot paths are the stable API (`context.ts:185-195`). The row offset of `top={-2}` depends on the host layout, which the docs do not promise. A host change to the border row or the prompt bar will move the overlay to a wrong row.
- The host does not know about the overlay. `promptMetadataLayout` does not subtract its width (`metadata.tsx:131-163`).
- Another Plugin with `replace: "prompt.footer"` suppresses the claim and thus the overlay (see section 1.4 of the layout research).

## 3. Plugins that draw in the prompt bar

| Plugin | Content | Method | Source |
|---|---|---|---|
| `oc-tps` (npm `oc-tps` 0.0.12, `Tarquinen/oc-tps`) | `TPS … \| AVG … \| TTFT …` | `append: "prompt.footer"`, box with `position="absolute" right={2} bottom={2} height={1}`. Session screen and normal mode only. | `tui.tsx:99` and `:220-226` at commit `2b7352a` |
| `statusline` in `cogikyo/dotfiles` (not on npm) | Context gauge with dots and an icon | `append: "prompt.footer"`, component `Bar`, box with `position="absolute" top={-2} right={2}` | `config/opencode/plugins/statusline/tui.tsx:69-72` and `:303` at commit `81a710b` |

No built-in Plugin in `packages/tui/src/feature-plugins/` draws in the prompt bar. A GitHub code search for `"prompt.footer"` found no other Plugin with an overlay in the prompt bar. The search does not cover private code.

## 4. Input, width, and narrow rows

- Input: the claim gets the `prompt.footer` input `{ sessionID?, mode, showDetails }` (`context.ts:164-168`, `prompt/index.tsx:1799-1803`). `sessionID` is empty on the home screen. The Plugin can hide the overlay in shell mode with `mode`.
- Width: the host gives no width. The absolute box takes the width of its content. The prompt bar has the width of the prompt box. On the home screen the prompt box has a maximum of 75 columns (`packages/tui/src/routes/home.tsx:104`).
- Narrow row: the host makes the model text shorter for its own items only (`metadata.tsx:131-163`). The overlay then draws over the variant and the model text (section 2.2). The Plugin must measure the free space itself. A method to do this is UNCLEAR. The Plugin can read the terminal width, and `context.ui.model.current()` gives the model ID but not the text of the prompt bar.

## 5. The `replace` claim on `prompt.footer`

- The overlay needs only an `append` claim on `prompt.footer`. The host footer stays, with the spinner, the interrupt status (`esc again to interrupt`), the location label, and the key hints of `opencode.prompt.footer`.
- A `replace: "prompt.footer"` claim can also hold the overlay, because the overlay is in the Plugin content of the boundary. The `replace` claim then also removes the host footer, as before.
- Thus the decision for `replace` does not depend on the overlay.

## Sources

Official source, `anomalyco/opencode`:

- Tag `v2.6.6`: https://github.com/anomalyco/opencode/tree/v2.6.6
  - Slot types and `ui.model`: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/plugin/src/tui/context.ts
  - Prompt: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/component/prompt/index.tsx
  - Prompt bar: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/component/prompt/metadata.tsx
  - Usage limit label: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/component/usage.tsx
  - Slot component: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/plugin/render.tsx
  - `PluginBoundary`: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/plugin/api.tsx
  - Home route: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/routes/home.tsx
  - Session route: https://github.com/anomalyco/opencode/blob/v2.6.6/packages/tui/src/routes/session/index.tsx
- Tag `v2.5.1`: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/component/prompt/index.tsx
- Plugin discovery at `v2.5.1` (for the scratch run): https://github.com/anomalyco/opencode/blob/v2.5.1/packages/tui/src/plugin/discovery.ts
- Branch `dev` at `e77e773daa`: https://github.com/anomalyco/opencode/blob/e77e773daa/packages/cli-rs/crates/plugin/src/slot.rs

Third-party Plugins:

- `oc-tps`: https://github.com/Tarquinen/oc-tps/blob/2b7352a528f431c0c2284eea7d58fb193e6aea82/tui.tsx and https://www.npmjs.com/package/oc-tps
- `statusline` in `cogikyo/dotfiles`: https://github.com/cogikyo/dotfiles/blob/81a710b84c4fee632b680f6b8d692e55aa5e59fa/config/opencode/plugins/statusline/tui.tsx
