# Contract versions stay supported in a major version

Each release of a major version supports all contract versions that this major version supported before. Only a major release can end the support for an old contract version, and there is no minimum time of support. External Sidebar plugins come from other authors, and a user cannot build them again. Thus a minor release must not stop them.

## Consequences

- A new contract version is a minor release while the old contract versions still work.
- The code that draws an old contract version stays at least until the next major release.
- A user of an old External Sidebar plugin can stay on the old major version of this Plugin. That major version gets no more corrections.

## Sources

- [Which package gives the types, the register function, and the shared parts?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/182)
- [How long does this Plugin support an old contract version?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/187)
