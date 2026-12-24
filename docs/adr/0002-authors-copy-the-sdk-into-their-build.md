# The build of an author copies `/sdk`

Authors import the types, the register function, and the shared parts from the subpath `@a1exk-dev/opencode-status-sidebar/sdk`. The build of the author copies this code into the author's own `dist/tui.js`, so this Plugin is only a dev dependency of the author. We selected the copy to keep the contract at run time small. The props of the shared parts are not a part of that contract.

## Considered Options

- **The shared parts of the installed Plugin:** each prop becomes a part of the contract at run time. A removed or renamed prop then breaks each published External Sidebar plugin.
- **A Solid context object on `globalThis`:** it works, but it adds a second global key with its own version. The 2 versions can then disagree.
- **A second npm package:** it needs its own version, release, and changelog.

## Consequences

- A new look of a shared part reaches an External Sidebar plugin only after its author builds it again.
- A copy has its own Solid context. The Sidebar thus gives the theme, the clock, and the width of the title row to the copy through the field `internal` in the input of `create`.
- The names, the props, and the types of `/sdk` are public. We can add a shared part in a minor release, but we can remove one only in a major release.

## Sources

- [How can one Plugin give types and components to a different Plugin?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/177)
- [Which package gives the types, the register function, and the shared parts?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/182)
- [Which shared parts become public?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/183)
