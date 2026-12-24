# The registry is on `globalThis`, and its outer form never changes

External Sidebar plugins register in one shared registry on `globalThis`, with the key `Symbol.for('a1exk-dev.opencode-status-sidebar')`. opencode gives each Plugin its own module instances and no way to add a slot, so `globalThis` is the place that all Plugins can reach. Each author's Plugin has its own copy of the registry code, possibly from a different version. Thus the key, the members of the registry, and the 2 members of an entry stay the same in all versions.

## Considered Options

- **A slot for External Sidebar plugins:** the opencode SDK does not export `Slot`, and a claim on an unknown slot below `sidebar.content` becomes an `append` on `sidebar.content`.
- **A variable in a module of this Plugin:** each Plugin gets its own instance of the module, so the Plugins do not share the variable.
- **A version in the key, for example `sections.v1`:** Plugins with different versions then use different registries. This Plugin cannot see the entry of the other version, and it cannot tell the user which Plugin to update.

## Consequences

- Each entry holds its contract version. All other changes go through this version.
- A change of the outer form stops the External Sidebar plugins that authors already published, and no toast can tell the user the cause.

## Sources

- [Can a third-party Plugin register its own Section?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/21)
- [What is the contract of an External Sidebar plugin, and how does it register?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/179)
