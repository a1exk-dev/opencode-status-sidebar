# Changelog

## Unreleased

### Changed

- Change the package to export `./dist/tui.js` and ship only `dist`, so that opencode draws the Plugin after an npm install ([#38](https://github.com/a1exk-dev/opencode-tui/pull/38)) (Aliaksandr Katkou)
- Change the peers `@opentui/core`, `@opentui/solid`, and `solid-js` to optional ([#38](https://github.com/a1exk-dev/opencode-tui/pull/38)) (Aliaksandr Katkou)
- Replace the opencode sidebar Sections and the opencode `<directory>:<branch>` row by default, so that a user needs no `-opencode.sidebar.*` entry in `cli.json` (Aliaksandr Katkou)

### Added

- Add the package identity `@a1exk-dev/opencode-tui`, the bun and Node toolchain, and the `check` and `fix` scripts ([#15](https://github.com/a1exk-dev/opencode-tui/pull/15)) (Aliaksandr Katkou)
- Add the `dev` Compose service that runs all checks with only Docker ([#15](https://github.com/a1exk-dev/opencode-tui/pull/15)) (Aliaksandr Katkou)
- Add the README, the contributor docs, the pull request template, and the bug report and feature request forms ([#15](https://github.com/a1exk-dev/opencode-tui/pull/15)) (Aliaksandr Katkou)
- Add the CI workflow with the required checks `check` and `image`, and the source-branch, auto-merge, and back-merge workflows ([#15](https://github.com/a1exk-dev/opencode-tui/pull/15)) (Aliaksandr Katkou)
- State opencode 2.5.1 as the minimum version in the README, the bug report form, and the bug reporting doc ([#38](https://github.com/a1exk-dev/opencode-tui/pull/38)) (Aliaksandr Katkou)
- Add the `build` script that writes `dist/tui.js` from `src/`, with the host imports as `opentui:runtime-module:*` ids ([#38](https://github.com/a1exk-dev/opencode-tui/pull/38)) (Aliaksandr Katkou)
- Add the Plugin `a1exk-dev.opencode-tui` in the package `@a1exk-dev/opencode-tui`, with the options `sidebar` and `statusLine` and the versions footer at the bottom of the sidebar ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add a build step that puts the value of each JSON import into `dist/`, so that `dist/tui.js` holds the opencode-tui version ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add the Status line on the session screen, with TTFT, PP, and TG of the last turn and the key hints `esc interrupt` and `ctrl+p commands` ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add the Section container in the sidebar, so that a left click on a title row folds or expands a Section and the fold state stays after a restart ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add a toast on the first run and an install step in the README that give the `-opencode.sidebar.*` entry, so that a user knows how to remove the opencode sidebar Sections ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add the hint `esc again to interrupt` in the warning color to the Status line after the first `esc`, so that a user knows that the next `esc` stops the reply ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add an error toast when opencode-tui cannot save the fold state or the first-run flag ([#56](https://github.com/a1exk-dev/opencode-tui/pull/56)) (Aliaksandr Katkou)
- Add the option `sidebarMode` with the values `"replace"` and `"append"`, so that a user can keep the opencode sidebar Sections and the opencode directory row with `"append"` (Aliaksandr Katkou)
- Add a warning toast for an incorrect `sidebarMode` value, and a warning toast when `sidebar: false` and `sidebarMode` occur together (Aliaksandr Katkou)

### Removed

- Remove the `@opencode/plugin` peer ([#38](https://github.com/a1exk-dev/opencode-tui/pull/38)) (Aliaksandr Katkou)
- Remove the first-run toast, its storage flag `first-run`, and the README step for the `-opencode.sidebar.*` entry (Aliaksandr Katkou)

### Fixed

- Fix the invisible versions footer in a light opencode theme, so that the footer takes its colors from the opencode theme and shows the Theme `inherit` (Aliaksandr Katkou)
