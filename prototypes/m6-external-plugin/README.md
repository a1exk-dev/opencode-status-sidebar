# Prototype: the full path of an External Sidebar plugin

This code is throwaway code. Do not merge it. It answers the ticket [Does the full path of an External Sidebar plugin work in a real opencode?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/188).

## Result

The full path works in opencode 2.5.1 and 2.6.7, and the 2 versions gave the same results. The check for this Plugin after 10 seconds has 2 problems. The section "Problems" gives them.

| Question | Result |
| --- | --- |
| Does a Plugin draw when `Bun.build` builds it with `sdk.js` from an `npm pack` file? | Yes. Its type check with the `.d.ts` files also passes. |
| Do the theme, the clock, and the width of the title row reach the copy? | Yes. `ListRow` changes its color with the theme, the mark moves, and `Tally` changes to its short form. |
| Does a late entry appear, also in the open settings view? | Yes. When the entry goes away, its open level goes back to `Plugins`. |
| Does the entry go away when the user turns the Plugin off? | Yes. It also comes back. |
| Do 2 different copies draw at the same time? | Yes. |
| Does the toast show when this Plugin is absent? | Yes, 10 seconds after the start of the first Plugin. |

## Problems

1. The toast is incorrect during a slow first install from `opencode.json`. opencode starts the Plugins of `cli.json` before the server installs the packages of `opencode.json`. With a download of 14 seconds, the toast showed after 10 seconds, and the Sidebar drew 4 seconds later. With this Plugin in `cli.json`, opencode starts no Plugin before all installs end, so the toast did not show.
2. The toast showed after the user turned this Plugin off, when the check ran later. `src/plugins/external.ts` now marks the check as done when this Plugin starts, and the toast does not show.

## Run it

Run these commands in the root of the repo. They need bun, tmux, and Python 3. They use a separate HOME folder and call no model.

```sh
prototypes/m6-external-plugin/pack.sh /tmp/m6-proto/pk
python3 prototypes/m6-external-plugin/scenarios.py /tmp/m6-proto/pk "$(which opencode)" new
```

To run only some scenarios, add their names, for example `draw late slow_server`.

## Files

- `src/sdk.ts` and `src/sdk/`: the small `/sdk`, with the registry and the register function.
- `src/plugins/external.ts`: the reader of the registry.
- `weather/` and `builds/`: the 2 Plugins of an author. `pack.sh` changes the copy of `builds`, so its `done` mark is `B`.
- `scenarios.py` and `drive.py`: the runs in a real opencode.

5 tests of `test/settings-sequence.test.ts` fail, because the prototype keeps the absent ids and compares the saved sequence with an empty list.
