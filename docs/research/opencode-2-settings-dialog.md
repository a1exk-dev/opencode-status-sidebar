# A settings dialog of a Plugin in opencode 2

Question: what can a settings dialog of a Plugin do in opencode 2? Ticket: [What can a settings dialog of a Plugin do in opencode 2?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/153).

## Sources and versions

| Source               | Oldest version                       | Newest version                       |
| -------------------- | ------------------------------------ | ------------------------------------ |
| `anomalyco/opencode` | tag `v2.5.1` (the minimum version)   | tag `v2.6.7`                         |
| `anomalyco/opentui`  | tag `v0.9.13` (in opencode `v2.5.1`) | tag `v0.9.18` (in opencode `v2.6.7`) |

- A path that starts with `tui/` is in `packages/tui/src/` of opencode. A path that starts with `plugin/` is in `packages/plugin/src/tui/` of opencode. A path that starts with `keymap/` is in `packages/keymap/src/` of OpenTUI.
- When a citation gives 2 line numbers, the first is for the oldest version and the second is for the newest version. One line number is correct for the 2 versions.
- **(read)** marks a fact from the source. **(run)** marks a fact that a run showed.
- The run was on 2026-12-23, in the released Linux binaries `v2.5.1` and `v2.6.7`. It used `--standalone`, a scratch `HOME`, and tmux with 160 columns and 45 rows, unless the text gives another size. 2 throwaway Plugins drew the dialog and registered commands with the same names.
- The 2 versions gave the same results in each check. `plugin/context.ts`, `tui/plugin/api.tsx`, and `tui/context/keymap.tsx` are identical at the 2 tags.

## Verdicts

| Question                              | Verdict                                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Sizes                                 | 3 fixed widths: 60, 88, and 116 columns. The content gives the height.                                                  |
| Positions                             | Always in the horizontal center. The top is at 1/4 of the screen, or the dialog is in the vertical center.              |
| Sidebar while the dialog is open      | It stays mounted and draws again, but it is dark. The dialog covers a part of it on a screen narrower than 144 columns. |
| Own rows, keys, clicks, and scroll    | POSSIBLE.                                                                                                               |
| Levels with `esc`                     | POSSIBLE with one dialog that keeps its own level.                                                                      |
| Slash command, palette entry, and key | POSSIBLE with one command in `context.keymap.layer`.                                                                    |
| Name that exists                      | No error. The list shows 2 equal slash names.                                                                           |
| Home screen                           | POSSIBLE with the slash command, the palette, and the key.                                                              |
| Session of a subagent                 | POSSIBLE with the key only. The slash command and the palette do not open there. The Sidebar is hidden.                 |

## 1. Size, position, and the Sidebar

### Size and position

`context.ui.dialog.set` takes only `size` and `centered` (`plugin/context.ts:332-337`) (read).

| `size`   | Width | Smallest screen width where the dialog does not cover the Sidebar |
| -------- | ----- | ----------------------------------------------------------------- |
| `medium` | 60    | 144                                                               |
| `large`  | 88    | 172                                                               |
| `xlarge` | 116   | 200                                                               |

- The widths are in `tui/ui/dialog.tsx:30-34`, `:31-35`. The maximum is the screen width minus 2 (`:81`, `:117`) (read).
- The last column is a calculation. The dialog is in the horizontal center of the full screen, and the Sidebar has 42 columns at the right side (`tui/ui/layout.ts:1`). Thus the screen width must be at least the dialog width plus 84.
- `centered: false` is the default. It puts the top at 1/4 of the screen height. `centered: true` puts the dialog in the vertical center (`tui/ui/dialog.tsx:64-67`, `:96-99`) (read, run).
- Each `show` sets `medium` and `centered: false` again. Call `set` after `show` (`tui/ui/dialog.tsx:476-486`, `:519-531`) (read).
- `set` also works while the dialog is open. The dialog keeps its state (run).
- The dialog has no height setting. The screen cuts content that is too high. The Plugin must limit the height of its list. opencode uses `Math.floor(height / 2) - 6` rows for its own lists (`tui/ui/dialog-select.tsx:279`, `:288`) (read).
- `v2.6.7` can move a dialog up when its content is too high (`fit`, `tui/ui/dialog.tsx:554`). The Plugin interface does not give this function (read).

No documented option puts the dialog at the left side. In the run, the Plugin found the parent boxes from the `ref` of its own box. It changed `alignItems` of the outer box to `flex-start`, and the dialog moved to the left edge. The Plugin also made the background of that box transparent. These changes use host boxes that are not a documented interface, so a new version can break them.

### Sidebar

- The Sidebar stays mounted. A counter in the Sidebar changed each second while the dialog was open. A key in the dialog changed a signal, and the Sidebar showed the new value at once (run).
- opencode draws a black layer with an opacity of 150/255 on the full screen, below the dialog (`tui/ui/dialog.tsx:70`, `:102`) (read). White Sidebar text (255) became grey (105), which is about 41% of the brightness (run).
- The dialog covers only its own rows. The other rows of the Sidebar stay visible (run).
- opencode shows the Sidebar without a user action only when the session area is wider than 120 columns (`tui/component/session-frame.tsx:108`, `:109`) (read). Thus from 121 to 143 columns, a `medium` dialog covers a part of the Sidebar. At 121 columns, it covers about 12 columns (calculated from the run).
- At 120 columns or less, the user can open the Sidebar on top of the transcript. The dialog then opens on top of the Sidebar, and the Sidebar stays open after the dialog closes (run at 100 columns).
- A click on the Sidebar closes the dialog, because the black layer takes the click (`tui/ui/dialog.tsx:54-60`, `:86-92`) (read, run). The user cannot use the Sidebar while the dialog is open.

## 2. Rows, keys, mouse, and scroll

The Plugin draws the full content of the dialog. Host components such as `DialogSelect` are not exports of the Plugin package. `context.ui.dialog.select` closes after a selection (`tui/plugin/api.tsx`, `select`) (read), so it does not fit a view with toggles.

### Keys

The dialog needs no focused element. Its component calls `context.keymap.layer` with `mode: 'modal'`, and holds the selected row in a signal.

```tsx
context.keymap.layer(() => ({
  mode: 'modal',
  commands: [
    { bind: 'down', title: 'Next setting', group: 'Dialog', run: () => move(1) },
    { bind: 'space', title: 'Change setting', group: 'Dialog', run: toggle },
    { bind: 'escape', title: 'Back', group: 'Dialog', run: back },
  ],
}));
```

- These keys reached the Plugin in the run: `up`, `down`, `left`, `right`, `return`, `space`, `tab`, `escape`, `?`, letters, `ctrl+p`, `ctrl+t`, and `<leader>n`.
- The layer goes away with the component that made it (`tui/plugin/api.tsx:210-222`) (read).
- opencode takes the focus from the prompt when the dialog opens, and gives it back when the dialog closes (`tui/ui/dialog.tsx:394-411` and `:471`, `:435-452` and `:514`) (read). The prompt kept its text. A letter with no binding went nowhere (run).

### Keys that the host takes first

The newest layer wins when 2 layers have the same priority (`keymap/services/layers.ts:44-45`). The layer of the dialog is newer than the host layers, so its bindings win (read). In the run, `<leader>n` ran the command of the dialog, not `session.new` of the host.

The exceptions and the open host keys are:

| Key                                                                                | What occurs while the dialog is open                                                                                                                                      |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `escape` or `ctrl+c` with selected text                                            | The host uses the key for the selection before each layer (`tui/app.tsx:617-624`, `:609-616`, and `tui/util/selection.ts:65-101`, `:84-120`). The run confirmed `escape`. |
| `escape` with no Plugin binding                                                    | The host closes the dialog (`tui/ui/dialog.tsx:418`, `:459`).                                                                                                             |
| `ctrl+c` with no Plugin binding                                                    | The host closes the dialog at each level (`tui/ui/dialog.tsx:433`, `:474`) (run). With text in a focused input, it first deletes the text (read).                         |
| `<leader>b`                                                                        | The host hides or shows the Sidebar, saves this setting, and closes the dialog (`tui/component/session-frame.tsx:195-198`, `:196-199`) (run).                             |
| `<leader>l` and `ctrl+o`                                                           | The host replaces the dialog with its own dialog (run).                                                                                                                   |
| `<leader>n`, `<leader>w`, `alt+up`, `alt+down`, `ctrl+tab`, and `<leader>1` to `0` | The host opens, closes, or changes a session (`tui/app.tsx:121-140`, `:122-141`, and `:1343-1353`, `:1368-1378`) (read).                                                  |
| `ctrl+z`                                                                           | The host suspends the terminal UI (`tui/app.tsx:1338-1341`, `:1363-1366`) (read).                                                                                         |

The host keys in the last 4 rows use the mode `global`. A binding of the same key in the dialog layer hides them. The table gives the default keys.

### Mouse and scroll

- `onMouseUp` on a row gets the click, and the dialog stays open (run). A drag that starts and ends on a row also gives `onMouseUp`, so a text selection can change a setting (run). Check `renderer.getSelection()` before the change.
- A `<scrollbox>` with a fixed height scrolls with the wheel, 1 row for each step (run).
- `scrollBox.scrollChildIntoView(id)` keeps the selected row visible when the user moves with the arrow keys (run).
- A click outside the dialog closes the dialog at each level (`tui/ui/dialog.tsx:54-60`, `:86-92`) (read, run).

## 3. Levels

POSSIBLE. opencode has no public stack of dialogs. `show` closes the old dialog, calls its `onClose`, and shows the new dialog (`tui/plugin/api.tsx:364-366`, `tui/ui/dialog.tsx:468-487`, `:511-532`) (read). Thus keep one dialog open, and hold the level in a signal.

```tsx
const back = () => {
  if (level() === 'top') {
    return false;
  }
  setLevel('top');
};
```

- `false` tells the keymap to continue with the next layer (`keymap/services/command-executor.ts:115`). The host then closes the dialog and calls `onClose` (read). In the run, `escape` went from level 2 to level 1, then to the top, and then closed the dialog.
- `context.ui.dialog.confirm` and `prompt` replace the settings dialog. In the run, the Plugin opened the settings dialog again after the answer. The Plugin must keep the level and the selected row outside the component, or draw the question as a level.
- `ctrl+c`, a click outside the dialog, and a host dialog close all levels. Save each change at once, not when the dialog closes.
- A route change does not close the dialog. The dialog stayed open when the Plugin went from a session to the home screen (run).
- An error in the render code closes the dialog and shows a toast (`tui/plugin/api.tsx:128-132`, `PluginBoundary`) (read).

## 4. How the user opens the dialog

One command gives the 3 ways:

```tsx
context.keymap.layer(() => ({
  mode: 'global',
  commands: [
    {
      id: 'example.settings',
      title: 'Example settings',
      group: 'Example',
      palette: true,
      slash: { name: 'example' },
      bind: '<leader>k',
      run: openSettings,
    },
  ],
}));
```

- The slash command, the palette entry, and `<leader>k` each opened the dialog (run). The key also works while the user types, and the prompt keeps its text (run).
- `slash.aliases` gives more names. `slash.arguments: true` keeps the command in the prompt and gives the text after the name to `run` (`plugin/context.ts:428-433`) (read).
- The user cannot change the key in `keybinds` of `cli.json`. opencode accepts only its own command IDs there (`tui/config/keybind.ts:316`, `:351-353`) (read).
- The mode `global` keeps the key active while a dialog is open. A second `<leader>k` closed the dialog and opened a new one at the top level (run). `enabled` or a check in `run` can prevent this.

### When the name exists

opencode gives no error and no warning. A Plugin can find a used name with `context.keymap.commands()`, but the list changes later (see [Which keys, mouse input, and settings can a Plugin use?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/22)).

| Same name                                       | Result                                                                                                                                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slash name of a different Plugin                | The list shows 2 rows with the same name. Only the description is different. `enter` ran the first row, which was the Plugin that loaded last (run).                                                                                  |
| Slash name of opencode, for example `/settings` | The list shows 2 rows. The row of opencode was first, and `enter` opened the settings of opencode (run).                                                                                                                              |
| Slash name of a command in the config           | The list also shows 2 rows (`tui/component/prompt/autocomplete.tsx:483-508`, `:617-642`). With `arguments: true`, a submitted prompt runs the Plugin command first (`tui/component/prompt/index.tsx:1301-1318`, `:1310-1327`) (read). |
| Command ID                                      | The palette shows only one entry, and `dispatch` runs only the newest command. The other command is hidden (run with 2 Plugins).                                                                                                      |
| Key                                             | The newest active layer wins. With 2 Plugins, the Plugin that loaded last got the key (run). On the session screen, some host layers are newer than the Plugin layer (issue 22).                                                      |
| Palette title                                   | Each command ID has its own entry (read).                                                                                                                                                                                             |

The search score and the description change the order of 2 equal slash names (`tui/component/prompt/autocomplete.tsx:568-591`, `:704-727`) (read). Do not depend on the order. Use a name that is specific to this Plugin.

These are the slash names of opencode that are most similar to a settings view: `/settings`, `/plugins`, `/status`, `/stats`, `/themes`, and `/debug` (`tui/app.tsx:1074-1158`, `:1099-1183`, and `tui/feature-plugins/system/`) (read).

## 5. Home screen and the session of a subagent

| Place                 | Slash command          | Palette                 | Key          | Sidebar       |
| --------------------- | ---------------------- | ----------------------- | ------------ | ------------- |
| Home screen           | Opens the dialog (run) | Opens the dialog (read) | Opens (read) | There is none |
| Session               | Opens (read)           | Opens (run)             | Opens (run)  | Visible       |
| Session of a subagent | Not available (run)    | Not available (run)     | Opens (run)  | Hidden        |

- The dialog provider is above the router, so the dialog does not need a session (`tui/app.tsx:433-449`, `:426-442`) (read).
- In the session of a subagent, the picker of opencode takes the place of the prompt. It sets the mode `composer` (`tui/routes/session/composer/index.tsx:45`). The key of the palette works only in the mode `base` (`tui/app.tsx:1334-1336`, `:1359-1361`) (read). A layer with the mode `global` still works.
- The Sidebar is hidden there before opencode reads a setting (`tui/component/session-frame.tsx:110`, `:111`) (read).
- `escape` closed only the dialog. The session of the subagent stayed open (run).
- The dialog also opens when the Sidebar is off, because the Plugin registers the command in `setup`, not in the Sidebar component (read).

## Limits for the design

1. "The Sidebar stays visible next to the dialog" is true only with `medium` and a screen of 144 columns or more. Below 144 columns, the dialog covers a part of the Sidebar.
2. The Sidebar is dark behind the dialog, so it shows changes but not the true colors.
3. Without a key, the user cannot open the settings view in the session of a subagent.
4. `ctrl+c` and a click outside close the dialog at each level. Save each change at once.
5. The slash name must not be `/settings`.

## Not verified

- The dialog while a permission request or a form is open.
- A text input in the dialog.
- The keys that have only the mark (read) in the table of host keys.
- The dialog together with the vertical session tabs.
- A slash name that is also a command in the config.

<!-- cspell:words anomalyco keybind keybinds -->
