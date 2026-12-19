# Contributing

This file tells you how to send a change to the code or the docs. To report a bug or to propose a feature, read [docs/bug-reporting.md](docs/bug-reporting.md).

## Start with an issue

Open an issue before you start a large change. The maintainer can then tell you if the change fits the project.

## Set up the project

[docs/development.md](docs/development.md) gives the 2 setup routes, the scripts, and the container.

## Branches

The project uses Git Flow. `develop` is the default branch.

| Branch           | Start from | Merge into |
| ---------------- | ---------- | ---------- |
| `feature/<name>` | `develop`  | `develop`  |
| `bugfix/<name>`  | `develop`  | `develop`  |
| `release/X.Y.Z`  | `develop`  | `main`     |
| `hotfix/<name>`  | `main`     | `main`     |

Open your pull requests into `develop`. Only `release/*` and `hotfix/*` branches merge into `main`.

## Commits

Write each commit message in the [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) form. For example:

```text
fix(sidebar): keep the folded state after a restart
```

The commit type decides the next version: `feat` gives a minor version, and `fix` gives a patch version.

## Changelog

Add one line for your change below the `Unreleased` heading of [CHANGELOG.md](CHANGELOG.md).

## Pull requests

1. Fill in each heading of the pull request template.
2. Show the result of `bun run check` or `docker compose run --rm dev` below "How verified".
3. Make all CI checks pass. GitHub does not merge a pull request with a failed check.

Only the owner merges pull requests. Auto-merge is on only for the pull requests of the owner.

## License

When you contribute, you agree that your contributions use the [MIT License](LICENSE).
