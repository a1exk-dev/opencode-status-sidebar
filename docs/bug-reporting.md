# Reporting bugs

Bug reports are public GitHub issues on [a1exk-dev/opencode-tui](https://github.com/a1exk-dev/opencode-tui).

## Report a bug

Open an issue with the [bug report form](https://github.com/a1exk-dev/opencode-tui/issues/new?template=bug-report.yml). The form asks for these facts:

- What you expected, and what you got.
- The steps to reproduce the bug. Include the `plugins` entry from your opencode config.
- The opencode version, from `opencode --version`. The plugin supports opencode 2.x only.
- The version of `@a1exk-dev/opencode-tui` that you use.

To propose a feature, use the [feature request form](https://github.com/a1exk-dev/opencode-tui/issues/new?template=feature-request.yml). When no form fits, open a [blank issue](https://github.com/a1exk-dev/opencode-tui/issues/new).

## Triage

Each new issue starts with the `needs-triage` label. The maintainer then gives the issue one of these labels:

| Label             | Meaning                                                               |
| ----------------- | --------------------------------------------------------------------- |
| `needs-info`      | The report needs more facts. The issue stays open until you add them. |
| `ready-for-agent` | The issue has all facts. An agent can do the work.                    |
| `ready-for-human` | The issue has all facts. A human must do the work.                    |
| `wontfix`         | The maintainer will not do the work.                                  |

Keep the issue about the behavior that you see. When a fix merges into `develop`, the issue closes.
