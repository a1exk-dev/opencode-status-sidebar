# Moving marks and long lists in the opencode 2 sidebar

Question: how can a Plugin draw a moving mark and a long list in the sidebar at a low redraw cost? Ticket: [How can a Plugin draw a moving mark and a long list in the sidebar?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/73).

## Sources and versions

| Source               | Oldest version                       | Newest version                       |
| -------------------- | ------------------------------------ | ------------------------------------ |
| `anomalyco/opencode` | tag `v2.5.1` (the minimum version)   | tag `v2.6.7`                         |
| `anomalyco/opentui`  | tag `v0.9.13` (in opencode `v2.5.1`) | tag `v0.9.18` (in opencode `v2.6.7`) |

- The OpenTUI version of each opencode tag is in the root `package.json` (`:55` at `v2.5.1`, `:54` at `v2.6.7`).
- A path that starts with `tui/` is in `packages/tui/src/` of opencode. A path that starts with `core/`, `solid/`, or `native/` is in `packages/<name>/src/` of OpenTUI.
- When a citation gives 2 line numbers, the first is for the oldest version and the second is for the newest version. One line number is correct for the 2 versions.

Runs are throwaway runs on 2026-12-21:

- **Host run**: a throwaway Plugin with a `replace` claim on `sidebar.content`, in the released binaries `v2.5.1` and `v2.6.6`. The terminal was tmux with 160 columns and 45 rows, and scratch XDG folders. `v2.6.7` has no GitHub release. Between `v2.6.6` and `v2.6.7`, `git diff` shows no change in `packages/tui/src`, `packages/plugin/src`, and `packages/theme/src`.
- **Library run**: a layout like the host layout in `testRender` of `@opentui/solid`, with `0.9.13` and `0.9.18`.

The 2 versions gave the same results in each run, unless the text says so.

## Verdicts

| #   | Question                                                      | Verdict                                                                                                                                                         |
| --- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | What gives a moving mark?                                     | POSSIBLE. `onAnimationTick` of `@opentui/solid` with one signal is a public API. The host element `<spinner>` also works, but it is not documented for Plugins. |
| 2   | How much does one frame draw again with 10 marks?             | 10 full-width rows of the screen buffer, and 10 cells in the terminal output. The rate is 12.5 frames each second when the marks share one clock.               |
| 3   | Does the host sidebar scroll, with the mouse wheel?           | YES.                                                                                                                                                            |
| 4   | Can a list have its own scroll, or a "more" row with a click? | POSSIBLE for the two.                                                                                                                                           |
| 5   | Which theme colors exist?                                     | `text.feedback.success`, `.warning`, `.error`, `.info`, and `hue.accent`.                                                                                       |
| 6   | How wide are the glyphs?                                      | OpenTUI counts each tested Nerd Font glyph and each text circle as 1 cell. The emoji circles count as 2 cells.                                                  |

## 1. Parts that give a moving mark

| Part                                               | Public for a Plugin?                                                                  | Frames each second with 10 marks | Facts                                                                                                                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onAnimationTick(fps, callback)` and one signal    | Yes, an export of `@opentui/solid` (`solid/elements/hooks.ts:39`)                     | 12.5                             | All subscribers share one clock (`core/renderer.ts:4695`, `:4766`). An `undefined` rate pauses it. The subscription ends with the component.                                              |
| A custom renderable with `animationFps`            | Yes, `core/Renderable.ts:187`, `:718`                                                 | 12.5                             | It uses the same clock. The Plugin must register an element name with `extend`.                                                                                                           |
| The host element `<spinner frames interval color>` | No. The host registers it for its own use (`tui/component/spinner-renderable.ts:126`) | 12.5                             | It worked in the host run. The Plugin docs and the Plugin types do not name it.                                                                                                           |
| The host component `Spinner`                       | No. `tui/component/spinner.tsx:12` is host code, and no Plugin module exports it      | -                                | -                                                                                                                                                                                         |
| `useTimeline()` with the default options           | Yes (`solid/elements/hooks.ts:159`)                                                   | 60                               | The default `frameRate` is 60 (`core/animation/Timeline.ts:530`). The host `targetFps` is 60 (`tui/app.tsx:259`, `:261`). Thus the timeline keeps the render loop on (`Timeline.ts:574`). |
| `useTimeline({ frameRate: 12.5 })`                 | Yes                                                                                   | 12.5                             | It uses the shared clock.                                                                                                                                                                 |
| One `setInterval` of 80 ms and one signal          | Yes                                                                                   | 12.5                             | It does not share frames with other animations by design. The Plugin must clear the timer.                                                                                                |
| 10 `setInterval` timers with different start times | Yes                                                                                   | 60                               | Each frame draws only the marks that changed. The number of frames is about 5 times higher.                                                                                               |

The frame rates come from the library run. The host run gave 12.5 for `onAnimationTick`, `<spinner>`, and one `setInterval`. The same Plugin with a mark that does not move gave 0 frames in 4 seconds.

`onAnimationTick` exists since OpenTUI `0.8.0`, which is the lowest peer version of this project (`solid/elements/hooks.ts:39` at tag `v0.8.0`).

```tsx
import { onAnimationTick } from '@opentui/solid';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const [frame, setFrame] = createSignal(0);
onAnimationTick(
  () => (running() ? 12.5 : undefined),
  (_deltaTime, ticks) => setFrame((value) => (value + ticks) % FRAMES.length),
);
```

The host spinner has these 10 braille frames and an interval of 80 ms (`tui/component/spinner-frames.ts:1`, `tui/component/spinner.tsx:34`).

### When a mark is not on the screen

- The Solid hook continues to tick when a parent has `visible={false}`. The host code comments say to mount it below `<Show>` (`tui/component/spinner.tsx:17`).
- A renderable with `animationFps` stops when `visible` is `false`. The library run gave 0 frames.
- A mark that the user scrolled off the screen continues to request 12.5 frames each second, with the hook and with `animationFps`. Each such frame draws 0 rows and 0 cells.
- The scroll box skips only its direct children, and only from 16 direct children (`native/scene.zig:701`, OpenTUI doc `components/scrollbox.mdx`, "Viewport culling"). The host puts all sidebar content in one child box (`tui/routes/session/sidebar.tsx`, the box around the `sidebar.content` slot). Thus the host scroll box never skips a single mark.

### The animation setting of the user

- opencode has the setting `animations` in `cli.json` (`tui/config/index.tsx:257`). The host `Spinner` shows `⋯` when the setting is `false` (`tui/component/spinner.tsx:27`).
- The Plugin Context has no member for this setting (`packages/plugin/src/tui/context.ts`, `interface Context`).
- With `"animations": false`, the bare `<spinner>` element and the Plugin marks still moved in the host run.
- One indirect signal exists. `context.keymap.commands()` lists the command `app.toggle.animations`. Its title is `Disable animations` when the setting is on, and `Enable animations` when the setting is off (`tui/app.tsx:1259-1260`, `:1285-1286`). The host run confirmed the 2 titles. The title is display text, not a documented interface.

## 2. Redraw cost of one frame

OpenTUI keeps the last frame and compares the inputs of each node. It clears and paints only the rows of the nodes that changed (`native/scene.zig:2612`, `planPaint`, and `:2661`, `planBands`). A row goes across the full terminal width, so the transcript cells on that row are also painted into the buffer. Then OpenTUI compares the cells of the rows and sends only the changed cells.

These are the values of `renderer.getNativeStats()` for one frame of the host run, with 10 marks on 10 rows at 160 x 45:

| Value                                                       | Result                  |
| ----------------------------------------------------------- | ----------------------- |
| Rows that the frame draws again (`damageRows`)              | 10 of 45                |
| Cells that the frame clears (`cellsCleared`)                | 1600 (10 x 160) of 7200 |
| Cells that the frame sends to the terminal (`cellsUpdated`) | 10                      |
| Frames each second                                          | 12.5                    |
| Frames that drew the full screen                            | 0                       |

- 1 mark costs 1 row (library run). The cost grows with the number of rows that hold a moving mark, not with the height of the sidebar.
- 10 marks with 3 rows between them cost the same 10 rows (library run). A frame can hold a maximum of 16 separate groups of rows. More groups join into the last group (`native/scene.zig:430`, `:2661`).
- An image or a video on the screen makes each frame a full-screen paint (`native/scene.zig:2604`, `:2714`, `:2722`). I read this in the source. I did not run it.
- While a session runs, the host prompt spinner has an interval of 40 ms, thus 25 frames each second (`tui/component/prompt/index.tsx:2115`, `:2128`). Marks on the shared clock use these frames (OpenTUI doc `application-apis/animation.mdx`, "Animation ticks"). I did not run this case.

## 3. Scroll of the host sidebar

- The slot `sidebar.content` is in a `<scrollbox>` that scrolls vertically (`tui/routes/session/sidebar.tsx`, same file at the 2 tags). The session title and the slot `sidebar.footer` are outside the scroll box, so they always stay on the screen.
- The scroll bar has 1 column at the right side. It shows when the content is higher than the scroll box. The content has 37 columns with and without the bar.
- The mouse wheel works. In the host run, wheel events scrolled a list of 60 rows to its last row.
- One wheel step moves 3 rows by default. The user can change the speed with `scroll.speed` or `scroll.acceleration` (`tui/util/scroll.ts`, `getScrollAcceleration`).
- The wheel needs the setting `mouse`, which is on by default (`tui/config/index.tsx:261`).
- The footer reduces the height of the scroll box. A Plugin that replaces `sidebar.footer` removes the opencode "Getting started" box and its rows.

## 4. A list with a row limit

### A "more" row

POSSIBLE. In the host run, a click on the row `9 more` changed a signal. The list grew from 3 to 12 rows, and the row text changed to `show less`. The row used `onMouseDown`, as the fold rows of the opencode sidebar items do (`tui/feature-plugins/sidebar/mcp.tsx:29-37`). opencode itself has no row limit in its sidebar lists. Its todo list and MCP list show all rows, or fold when they have more than 2 rows (`todo.tsx`, `mcp.tsx`).

### An inner scroll box

POSSIBLE. In the host run, a `<scrollbox height={4}>` in the sidebar scrolled with the wheel.

- The wheel step goes to the innermost scroll box that can still move in that direction (`core/lib/scroll-chain.ts`, `scrollOnce`).
- When the inner list is at its end, the next wheel step scrolls the full sidebar at once. The pointer does not move, so the inner list moves away from the pointer.
- The inner scroll box moves 1 row for each wheel step, because the default acceleration of OpenTUI is `LinearScrollAccel` (`core/renderables/ScrollBox.ts`, constructor). The host sidebar moves 3 rows. A Plugin can give its own `scrollAcceleration`, but the Plugin Context does not give the scroll setting of the user.
- Each scroll box hides its bar with `verticalScrollbarOptions={{ visible: false }}`. A visible bar uses 1 more column.

## 5. Theme colors

`context.theme` is a `ResolvedTheme` (`packages/plugin/src/tui/context.ts:560`). The type is in `packages/theme/src/tui/types.ts`, which is the same at the 2 tags. Each value is an `RGBA`.

| Role                 | Token                                        |
| -------------------- | -------------------------------------------- |
| Success              | `theme.text.feedback.success.base`, `.muted` |
| Warning              | `theme.text.feedback.warning.base`, `.muted` |
| Error                | `theme.text.feedback.error.base`, `.muted`   |
| Info                 | `theme.text.feedback.info.base`, `.muted`    |
| Accent               | `theme.hue.accent[100]` to `[900]`           |
| Interactive          | `theme.hue.interactive[100]` to `[900]`      |
| Text levels          | `theme.text.base`, `.muted`, `.faint`        |
| Feedback backgrounds | `theme.background.feedback.<kind>.base`      |

- Each theme must have the 4 feedback colors and the 3 hues `accent`, `interactive`, and `neutral` (`packages/theme/src/tui/schema.ts`). A Plugin needs no fallback.
- There is no `theme.accent` and no `theme.success`.
- In the default theme `opencode`, `accent` and `interactive` are the same blue (`tui/theme/assets/v2/opencode.json:237-238`, `:390-391`). A design that uses the two hues as 2 different meanings does not work there.
- `accent[500]` was `rgba(0.26, 0.38, 0.59)` in the host run, a dark blue on the dark theme. opencode uses `accent[200]` for most of its marks and `accent[500]` in the prompt (`tui/component/session-tabs.tsx`, `tui/component/prompt/index.tsx`). `src/sidebar/sidebar.tsx` uses `accent[500]` for the hover color.

opencode uses these colors for its own states:

| State                     | Color                            | Source                                       |
| ------------------------- | -------------------------------- | -------------------------------------------- |
| MCP connected             | `feedback.success.base`          | `tui/feature-plugins/sidebar/mcp.tsx`, `dot` |
| MCP failed                | `feedback.error.base`            | same                                         |
| MCP needs a sign-in       | `feedback.warning.base`          | same                                         |
| MCP disabled or pending   | `text.muted`                     | same                                         |
| Todo in progress          | `feedback.warning.base`          | `tui/component/todo-item.tsx:7`              |
| Todo cancelled            | `text.faint`, with strikethrough | `tui/component/todo-item.tsx:8`, `:21`       |
| Todo pending or completed | `text.muted`                     | `tui/component/todo-item.tsx:9`              |

## 6. Width of the glyphs

### The rule

- OpenTUI computes the width in native code from Unicode data. A code point with the East Asian Width "wide" or "fullwidth" has 2 cells. Each other printable code point has 1 cell (`native/utf8.zig:424`, `:435`, `eawToWidth`). The private-use code points of Nerd Fonts are in the second group.
- U+FE0F makes a 1-cell character 2 cells wide, except in `wcwidth` mode (`native/utf8.zig:561`, `:572`). U+FE0E adds no cell.
- OpenTUI selects the width mode from the terminal (`native/terminal.zig:1284`, `:1286`, `selectWidthMethod`). The host run in tmux gave `unicode`.
- opencode uses `Bun.stringWidth` in its own TypeScript code (`tui/util/string-width.bun.ts`). It gave the same results as the default mode for each glyph below.

### Measured widths

The library run measured the width of a `<text>` element:

| Glyphs                                                     | Cells                   |
| ---------------------------------------------------------- | ----------------------- |
| `●` `○` `◉` `◌` `◐` `•` `▪` `⬤` `⬖`                        | 1                       |
| `✓` `✔` `✗` `✕` `▶` `▼`                                    | 1                       |
| Braille `⠋`, octant U+1CD00                                | 1                       |
| Nerd Font U+E0A0, U+F111, U+F0E8, U+F144, U+F0765, U+F09D1 | 1                       |
| `⚪` `⚫` `🟢`                                             | 2                       |
| `▪` or `▶` with U+FE0F                                     | 2 (1 in `wcwidth` mode) |

### What the terminal draws

The width in OpenTUI is only a count. A terminal font can draw a Nerd Font glyph wider than 1 cell, and the glyph then goes into the next cell. `claude-tui` has this problem and puts 2 spaces after each Nerd Font mark (`ctui/plugins/marks.tsx`, `GAP`). OpenTUI also counts 1 cell, so the same condition applies to a Sidebar plugin. This run captured text, not pixels, so it does not show the drawn width.

### Marks of the opencode sidebar items

No opencode sidebar item uses a Nerd Font glyph, and none has a moving mark.

| Item           | Marks                                                                                        | Source in `tui/`                                            |
| -------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| MCP            | `•` for each server, `▼` and `▶` for the fold                                                | `feature-plugins/sidebar/mcp.tsx:68`, `:37`                 |
| Todo           | `[✓]` completed, `[•]` in progress, `[-]` cancelled, `[ ]` pending, `▼` and `▶` for the fold | `util/todo.ts:25-30`, `feature-plugins/sidebar/todo.tsx:33` |
| Footer         | `⬖` and `✕` in the "Getting started" box                                                     | `feature-plugins/sidebar/footer.tsx:38`, `:54`              |
| Context, Limit | none                                                                                         | `feature-plugins/sidebar/context.tsx`, `limit.tsx`          |

`claude-tui` uses 8 Nerd Font frames, U+F0A9E to U+F0AA5, with 100 ms for each frame (`ctui/plugins/marks.tsx`, `SWEEP`).

## Not verified

- How wide each terminal and font draws the Nerd Font glyphs and the circles. A person must look at the screen.
- The width in a terminal that draws "ambiguous" characters with 2 cells. OpenTUI counts them as 1 cell.
- The frame rate and the redraw cost while a session streams an answer.
- The full-screen paint with an image or a video on the screen, in a run.
- The mouse wheel in the overlay sidebar of a narrow terminal. The same `Sidebar` component draws the overlay.
- A run of `v2.6.7`. The source of the named packages is the same as in `v2.6.6`, which I ran.

<!-- cspell:ignore anomalyco scrollbox renderables RGBA rgba strikethrough fullwidth wcwidth ctui -->
