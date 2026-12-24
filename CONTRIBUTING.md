# Contributing

This file tells you how to send a change to the code or the docs. To report a bug or to propose a feature, read [docs/contributors/bug-reporting.md](docs/contributors/bug-reporting.md).

## Start with an issue

The Operator is the owner of this repo, who controls the project and its agents.

Open an issue before you start a large change. The Operator can then tell you if the change fits the project.

## Set up the project

[docs/contributors/development.md](docs/contributors/development.md) gives the 2 setup routes, the scripts, and the container.

## Branches

The project uses Git Flow. `main` is the default branch, and `develop` is the development branch.

| Branch           | Start from | Merge into |
| ---------------- | ---------- | ---------- |
| `feature/<name>` | `develop`  | `develop`  |
| `bugfix/<name>`  | `develop`  | `develop`  |
| `release/X.Y.Z`  | `develop`  | `main`     |
| `hotfix/<name>`  | `main`     | `main`     |

Open your pull requests into `develop`. Only `release/*` and `hotfix/*` branches merge into `main`.

`gh pr create` uses the default branch when you give no base branch. Thus give `--base develop`:

```sh
gh pr create --base develop
```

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
3. Make the required checks pass. GitHub does not merge a pull request until each required check passes.

[docs/contributors/development.md](docs/contributors/development.md#ci) tells when CI runs each check.

### Merge rules

GitHub protects `main` and `develop` with a ruleset for each branch. The rulesets apply to all persons, also to the Operator.

| Rule                         | `develop`            | `main`                            |
| ---------------------------- | -------------------- | --------------------------------- |
| Changes only by pull request | Yes                  | Yes                               |
| Required approvals           | 0                    | 0                                 |
| Required checks              | `check`, `image`     | `check`, `image`, `source-branch` |
| Merge methods                | Squash, merge commit | Merge commit                      |
| Deletion and force push      | Not permitted        | Not permitted                     |

- A feature or bugfix pull request into `develop` merges as one squash commit. GitHub uses the pull request title as the commit title. Thus write the pull request title in the Conventional Commits form.
- The `source-branch` check passes only for `release/X.Y.Z` and `hotfix/<name>` branches of this repo. The version in `package.json` and the top entry of `CHANGELOG.md` must also be correct, as the [version check](docs/contributors/development.md#version-check) tells. Open these pull requests with `--base main`.
- When a pull request merges, GitHub deletes its head branch. The rulesets keep `main` and `develop`.
- A pull request from a fork starts CI only after the Operator approves the run.

### Auto-merge

Only the Operator merges pull requests.

- When the Operator opens a pull request from this repo into `develop`, a workflow turns on squash auto-merge. The workflow also does this when the pull request becomes ready for review. GitHub then merges the pull request when the required checks pass. A draft pull request gets no auto-merge.
- Pull requests into `main` get no auto-merge. The Operator merges them with a merge commit.
- After a pull request merges into `main`, a workflow opens a pull request from `main` into `develop`, or reuses the open one. The workflow turns on auto-merge with a merge commit. When the pull request has a conflict, the workflow fails and gives the steps to fix the conflict.

## License

When you contribute, you agree that your contributions use the [MIT License](LICENSE).
