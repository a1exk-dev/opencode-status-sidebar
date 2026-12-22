# Development

This file tells you how to set up the project, run the checks, and find the code. For the plugin itself, read the [README](../README.md).

## Set up the project

Select one of the 2 setup routes.

### Route 1: Docker only

You need Docker with Compose. You do not need Node or bun on your machine.

```sh
git clone https://github.com/a1exk-dev/opencode-status-sidebar.git
cd opencode-status-sidebar
docker compose run --rm dev
```

The last command builds the image, installs the packages, and runs `bun run check`.

### Route 2: bun and Node

You need bun 1.4.4 and Node 26.4 or newer. `packageManager` in `package.json` gives the bun version. `.node-version` gives the Node version for your version manager.

```sh
git clone https://github.com/a1exk-dev/opencode-status-sidebar.git
cd opencode-status-sidebar
bun install
bun run check
```

## Scripts

| Script                   | What it does                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| `bun run check`          | Runs `lint`, `format`, `typecheck`, `test`, `spelling`, and `check:versions`. Changes no file. |
| `bun run build`          | Writes `dist/tui.js` from `src/`. See [Build](#build).                                         |
| `bun run fix`            | Runs oxfmt and `oxlint --fix`. These tools correct the problems that they can correct.         |
| `bun run lint`           | Runs oxlint with `@cloudflare/oxlint-config`, type-aware. Reports only.                        |
| `bun run format`         | Runs oxfmt in check mode. Reports only.                                                        |
| `bun run typecheck`      | Runs `tsc --noEmit` with TypeScript 7.                                                         |
| `bun run test`           | Runs the vitest tests on Node.                                                                 |
| `bun run spelling`       | Runs cspell on the Markdown and source files.                                                  |
| `bun run check:versions` | Fails when the version pins disagree. See [Version pins](#version-pins).                       |

`bun run check` runs each script, also after a script fails. You see all problems in one run.

## Container

`compose.yaml` has one service, `dev`. The `Dockerfile` starts from `node:26-slim` and adds the bun 1.4.4 binary.

- `docker compose run --rm dev` runs `bun run check`.
- To run a different command, put the command after `dev`:

  ```sh
  docker compose run --rm dev bun run test
  ```

- Before each command, the entrypoint runs `bun install --frozen-lockfile`.
- The container runs as the `node` user (uid 1000). On Linux, the files that the tools change keep your uid when your uid is 1000.
- A named volume holds `/app/node_modules`. Thus your host `node_modules` and the container `node_modules` stay separate. oxlint and oxfmt ship a different binary for each operating system.

To install the packages again from zero, delete the volume:

```sh
docker compose down --volumes
```

## Version pins

3 files pin the versions of Node and bun. The pins must agree.

| File            | Pin                                               |
| --------------- | ------------------------------------------------- |
| `Dockerfile`    | `ARG NODE_VERSION=26` and `ARG BUN_VERSION=1.4.4` |
| `.node-version` | `26`                                              |
| `package.json`  | `"packageManager": "bun@1.4.4"`                   |

When you change a version, change it in each file. `bun run check:versions` fails when the `Dockerfile` disagrees with `.node-version` or `packageManager`.

## CI

The `ci` workflow runs the checks. Each push to a branch starts one run of the checks. A same-repo pull request does not start a second run of the checks.

| Event                                                                         | `check`                                                         | `image`                                |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| Push to a branch with no open pull request, or with only a draft pull request | Runs                                                            | Does not run                           |
| Push to a branch with an open pull request that is not a draft                | Runs                                                            | Runs                                   |
| Push to `main`                                                                | Runs                                                            | Runs                                   |
| A same-repo pull request opens, reopens, or becomes ready for review          | Does not run. The push run reported `check` on the same commit. | Runs                                   |
| A push to a same-repo pull request                                            | Does not run. The push run reports it.                          | Does not run. The push run reports it. |
| A pull request from a fork, not a draft                                       | Runs                                                            | Runs                                   |
| A draft pull request                                                          | Does not run                                                    | Does not run                           |

- `check` sets up bun from `packageManager` and Node from `.node-version`. Then it runs `bun install --frozen-lockfile` and one step for each script: `lint`, `format`, `typecheck`, `test`, `spelling`, and `check:versions`.
- `image` builds the image and runs `docker compose run --rm dev`.
- In the push run, the `pr` job finds an open pull request that is not a draft for the branch. `image` runs only when the `pr` job finds one, or on `main`.
- A job that does not run never reports the name `check` or `image`. GitHub counts a skipped job as a passed check. Thus a skipped job shows the name `check (skipped)`, `image (skipped)`, or the expression of its name.
- A new push stops the older run of the same branch or pull request. Runs on `main` and `develop` always go to the end.
- The workflows pin each action to a full commit SHA, with the version in a comment. To update an action, find the commit of the new tag and change the SHA and the comment:

  ```sh
  gh api repos/actions/checkout/commits/v7.0.1 --jq .sha
  ```

The other workflows enforce Git Flow. [CONTRIBUTING.md](../CONTRIBUTING.md#merge-rules) gives the merge rules.

| Workflow        | When it runs                                                              | What it does                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source-branch` | A pull request into `main` opens, changes, reopens, or gets a push        | The `source-branch` job passes only `release/X.Y.Z` and `hotfix/<name>` from this repo.                                                           |
| `auto-merge`    | A pull request into `develop` opens, reopens, or becomes ready for review | Turns on squash auto-merge for the owner's pull requests from this repo that are not drafts.                                                      |
| `back-merge`    | A pull request into `main` merges                                         | Opens or reuses the pull request from `main` into `develop`, and turns on auto-merge with a merge commit. Fails with the fix steps on a conflict. |

## Layout

| Path       | Contents                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`     | The plugin source. The tests and the build read this folder. `src/tui.tsx` is the entry, and only the entry reads the Plugin Context. |
| `dist/`    | The output of `bun run build`. The package ships this folder, and `./tui` in `exports` points to `dist/tui.js`. Git ignores it.       |
| `test/`    | The vitest tests.                                                                                                                     |
| `scripts/` | The scripts of the checks and the workflows, for example `check-version-pins.ts` and `check-source-branch.ts`.                        |

## Build

opencode draws a Plugin from an npm install only when the package exports a built file. A source entry draws nothing. Thus `bun run build` writes `dist/tui.js` from `src/`.

```sh
bun run build
```

The build does these steps:

1. It deletes the old `dist/`.
2. It runs the Solid transform of `@opentui/solid` on each `.ts` and `.tsx` file in `src/`.
3. It puts the value of each JSON import into the result. For example, `import pkg from '../package.json' with { type: 'json' }` changes to `const pkg = {…};`. Thus `dist/tui.js` holds the opencode-status-sidebar version as text.
4. It rewrites the imports of the result. The 6 host packages `solid-js`, `solid-js/store`, `@opentui/solid`, `@opentui/solid/components`, `@opentui/core`, and `@opencode/plugin/tui` change to `opentui:runtime-module:<encodeURIComponent(id)>`. For example, `@opentui/solid` changes to `opentui:runtime-module:%40opentui%2Fsolid`. A relative `.ts` or `.tsx` import changes to `.js`. This applies to static and dynamic imports. Other imports stay as they are.
5. It writes the result to `dist/`, with the `.js` extension.

The build stops with a non-zero exit code when `src/tui.tsx` is not there. The build prints this error on stderr, and it writes no file in `dist/`. `scripts/inline-json.ts` holds the JSON step, and `test/inline-json.test.ts` tests it. `scripts/rewrite-imports.ts` holds the rewrite, and `test/rewrite-imports.test.ts` tests it. `scripts/build-sources.ts` finds the source files and gives the output path of each file, and `test/build-sources.test.ts` tests it.

CI does not build. The release job that the release milestone (M7) adds will build before `npm publish`, because the opencode installer runs no scripts.

### Local Plugin file

The tests import from `src/`, so they need no build. To see a change in opencode with no build, make the local Plugin file `.opencode/plugins/<name>/tui.tsx` in a test project. Let the file re-export the source:

```tsx
export { default } from '/absolute/path/to/opencode-status-sidebar/src/tui.tsx';
```

opencode compiles local source and draws it. Do not commit this file.

### Check the tarball

Before each release on a new opencode version, install the packed tarball. This check shows a change of the runtime-module id format.

```sh
bun run build
npm pack
OPENCODE_CLI_CONFIG_CONTENT='{"plugins":["file:/absolute/path/to/a1exk-dev-opencode-status-sidebar-<version>.tgz"]}' opencode
```

Open a session. The Plugin must draw in the sidebar.

## Render tests

`vitest.config.ts` compiles TSX with vite-plugin-solid for `@opentui/solid`. Thus a test can render a component with `testRender` from `@opentui/solid`. The render tests need Node 26.4 or newer.

`@opentui/solid` imports `solid-js/dist/solid.js`. `vitest.config.ts` sets the alias `solid-js` to the same file. Without the alias, the test code and `@opentui/solid` use 2 copies of Solid, and a signal change does not draw again. A second alias gives `solid-js/store` the build that agrees with `solid-js/dist/solid.js`.
