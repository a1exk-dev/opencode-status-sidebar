# Development

This file tells you how to set up the project, run the checks, and find the code. For the plugin itself, read the [README](../README.md).

## Set up the project

Select one of the 2 setup routes.

### Route 1: Docker only

You need Docker with Compose. You do not need Node or bun on your machine.

```sh
git clone https://github.com/a1exk-dev/opencode-tui.git
cd opencode-tui
docker compose run --rm dev
```

The last command builds the image, installs the packages, and runs `bun run check`.

### Route 2: bun and Node

You need bun 1.4.4 and Node 26.4 or newer. `packageManager` in `package.json` gives the bun version. `.node-version` gives the Node version for your version manager.

```sh
git clone https://github.com/a1exk-dev/opencode-tui.git
cd opencode-tui
bun install
bun run check
```

## Scripts

| Script                   | What it does                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `bun run check`          | Runs all scripts below, except `fix`. Changes no file.                                 |
| `bun run fix`            | Runs oxfmt and `oxlint --fix`. These tools correct the problems that they can correct. |
| `bun run lint`           | Runs oxlint with `@cloudflare/oxlint-config`, type-aware. Reports only.                |
| `bun run format`         | Runs oxfmt in check mode. Reports only.                                                |
| `bun run typecheck`      | Runs `tsc --noEmit` with TypeScript 7.                                                 |
| `bun run test`           | Runs the vitest tests on Node.                                                         |
| `bun run spelling`       | Runs cspell on the Markdown and source files.                                          |
| `bun run check:versions` | Fails when the version pins disagree. See [Version pins](#version-pins).               |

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

## Layout

| Path       | Contents                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`     | The plugin source. The package ships this folder. `./tui` in `exports` points to `src/tui.tsx`. The base plugin milestone (M3) adds that file. |
| `test/`    | The vitest tests.                                                                                                                              |
| `scripts/` | The scripts of the checks, for example `check-versions.ts`.                                                                                    |

The package has no build. opencode compiles the TS and TSX source when it loads the plugin.

## Render tests

`vitest.config.ts` compiles TSX with vite-plugin-solid for `@opentui/solid`. Thus a test can render a component with `testRender` from `@opentui/solid`. The render tests need Node 26.4 or newer.
