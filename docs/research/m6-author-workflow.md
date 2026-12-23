# How an author develops, builds, and publishes an opencode 2 Plugin

<!-- cspell:ignore anomalyco EALLOWGIT EALLOWREMOTE involvex keymaps msmirnyagin rjstone sato skalski smykla srcdocs subfolder subfolders zenobi -->

Question: which steps and tools does an author need, from an empty folder to a published opencode 2 TUI Plugin? Ticket: [How does an author develop, build, and publish an opencode 2 Plugin?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/178).

## Verdicts

| #   | Question                                                           | Verdict                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Which official tools, templates, and docs exist?                   | opencode gives docs and the types package `@opencode/plugin`. I found no official template and no scaffold command. The docs example of a TUI package does not draw after an install.                                     |
| 2   | Which community templates exist?                                   | Several exist. I found none that builds a TUI part that draws after an npm install.                                                                                                                                       |
| 3   | Does a published tool do the work of `scripts/build.ts`?           | YES. `Bun.build` with `createSolidTransformPlugin` from `@opentui/solid/bun-plugin` does it. The call needs 2 options, `moduleName` and `resolvePath`. It uses only public exports.                                       |
| 4   | Can an author see a change with no build? Does hot reload work?    | YES, for a local folder whose entry is the source. A saved change was on the screen in less than 0.2 seconds. Helper files in subfolders also reload.                                                                     |
| 5   | How can the template repo get a package that has no final version? | Use a prerelease on npm with the dist-tag `next`. It needs no setting in npm, bun, or opencode. npm 12 refuses the Git and tarball forms by default, and opencode cannot install a Git package that has a `build` script. |
| 6   | What does a GitHub template repo copy?                             | Files and folders of the default branch, or of all branches. It does not copy the history, labels, or rulesets. The author must set up the npm trusted publisher again.                                                   |

## Sources and versions

- opencode source: `anomalyco/opencode` at tag `v2.6.7` (the newest release on 2026-12-23) and tag `v2.5.1` (the minimum version). Paths that start with `packages/` or `services/` are in this repo.
- These files are identical at the 2 tags: `packages/util/src/npm.ts`, all files in `packages/tui/src/plugin/`, and `packages/plugin/src/source.bun.ts`.
- `@opentui/solid` and `@opentui/core` 0.9.19 from npm. opencode 2.6.7 contains OpenTUI 0.9.18, and opencode 2.5.1 contains 0.9.13.
- npm 11.21.3, npm 12.2.3 (the npm `latest`), and bun 1.4.2.
- **Read** marks a fact from a source or a document. **Run** marks a fact from a run on 2026-12-23.

The runs used the released Linux x64 binaries of opencode 2.5.1 and 2.6.7, in tmux, with `--standalone`. Each run had its own scratch home and XDG folders. The throwaway Plugin drew one row with a counter in the `home.footer` slot. A counter that increases proves that the host updates the signals of the Plugin. A local HTTP server took the place of the npm registry. Unless the text says so, the 2 versions gave the same result.

## 1. Official tools and docs

| Item                                                                                                                                                                 | What it gives                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [Building plugins](https://opencode.ai/docs/build/plugins) (`services/site/src/docs/content/build/plugins/index.mdx`)                                                | The parts of a package, the `exports`, local folders, and `npm publish`                                      |
| [Building TUI plugins](https://opencode.ai/docs/build/plugins/cli) (`build/plugins/cli.mdx` in the same folder)                                                      | The Plugin Context, the slots, the keymaps, and the storage                                                  |
| [Plugins](https://opencode.ai/docs/plugins) (`plugins.mdx` in the same folder)                                                                                       | The config, the package specs, the updates, and the reload                                                   |
| `@opencode/plugin`                                                                                                                                                   | The types and `Plugin.define`. opencode supplies the module at runtime.                                      |
| `opencode plugin add`, `list`, `check`, `update`, `remove`                                                                                                           | The install and the update. No command makes a new Plugin (`packages/cli/src/commands/commands.ts:302-348`). |
| [Official plugins](https://github.com/anomalyco/opencode/tree/v2.6.7/packages/plugins) and [opencode-plugin-lane](https://github.com/anomalyco/opencode-plugin-lane) | Examples of server parts. None has a TUI part for opencode 2.                                                |

- **Read:** In the repos of the `anomalyco` organization, the only template repos are not about opencode Plugins (GitHub API, field `isTemplate`).
- **Read:** [oc-plugin-rainbow](https://github.com/anomalyco/oc-plugin-rainbow) is an official TUI example, but it is for opencode 1 (`@opencode-ai/plugin`).

### The docs example does not draw

The docs tell an author to export `"./tui": "./src/tui.tsx"` with `"files": ["src", "gui"]` (`build/plugins/index.mdx:26-42`). The docs give no build step for the TUI part.

**Run:** I packed a Plugin with that layout. opencode installed it, and the load failed:

```text
Cannot find package 'react' imported from …/node_modules/t-srcdocs/src/tui.tsx
```

The test file had no JSX pragma. [How must a TUI Plugin package for an npm install?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/23) tested a source entry with more layouts: such an entry loads and draws nothing, or it does not load. A guide for authors must thus correct the official docs on this point.

## 2. Community templates

The table gives the result of a search on GitHub and npm on 2026-12-23. I read the file list and `package.json` of each one. I did not run them.

| Template                                                                                                                  | For opencode 2                 | TUI part                       | Build of the TUI part |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------ | --------------------- |
| [rjstone/opencode-plugin-template](https://github.com/rjstone/opencode-plugin-template)                                   | Yes, and opencode 1            | Yes, exports `src/tui/tui.tsx` | None                  |
| [sato942/opencode-plugin-template](https://github.com/sato942/opencode-plugin-template)                                   | Yes                            | No                             | None                  |
| [smykla-skalski/opencode-plugin-template](https://github.com/smykla-skalski/opencode-plugin-template)                     | Yes                            | No                             | None                  |
| [msmirnyagin/opencode-plugin-template](https://github.com/msmirnyagin/opencode-plugin-template)                           | Yes                            | No TUI file in the file list   | None found            |
| [zenobi-us/opencode-plugin-template](https://github.com/zenobi-us/opencode-plugin-template) (71 stars, last push 2026-01) | No, uses `@opencode-ai/plugin` | No TUI file in the file list   | None found            |
| npm `create-opencode-plugin` 0.0.1                                                                                        | No, uses `@opencode-ai/plugin` | No                             | None                  |
| npm `@involvex/create-opencode-plugin` 0.0.3                                                                              | Yes                            | No                             | None                  |

`rjstone/opencode-plugin-template` is the nearest one. Its TUI part exports source, so section 1 applies when a user installs it from npm.

These published packages show how other authors build a TUI part:

| Package                            | Build                                                                                         | Imports in the result    |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------ |
| `opencode2-pr-sidebar` 0.5.0       | `scripts/compile.mjs`, the same method as our `scripts/build.ts`                              | `opentui:runtime-module` |
| `opencode-skills-tui` 1.2.4        | `Bun.build` with the default plugin of `@opentui/solid/bun-plugin` and `packages: "external"` | Bare                     |
| `opencode2-feature-factory` 0.15.1 | `esbuild` with the automatic JSX runtime                                                      | Bare                     |

Section 3 shows that the default options, with bare imports, did not draw.

## 3. Build tools

### The published Bun plugin

- **Read:** `@opentui/solid` exports `./bun-plugin`. `createSolidTransformPlugin` takes `moduleName` and `resolvePath` (`scripts/solid-plugin.d.ts`).
- **Read:** `@opentui/core` exports `./runtime-plugin`. Its function `runtimeModuleIdForSpecifier` makes the `opentui:runtime-module:*` id (`runtime-plugin.d.ts`).
- **Read:** opencode uses the same 2 functions to load a local Plugin (`packages/tui/src/plugin/runtime-plugin-support.bun.ts`, and `scripts/runtime-plugin-support-configure.js` of `@opentui/solid`).

This is a full build script. An author runs it with `bun build.ts`:

```ts
import { runtimeModuleIdForSpecifier } from '@opentui/core/runtime-plugin';
import { createSolidTransformPlugin } from '@opentui/solid/bun-plugin';

const host = new Set([
  'solid-js',
  'solid-js/store',
  '@opentui/solid',
  '@opentui/solid/components',
  '@opentui/core',
  '@opencode/plugin/tui',
]);

const result = await Bun.build({
  entrypoints: ['src/tui.tsx'],
  outdir: 'dist',
  target: 'bun',
  format: 'esm',
  external: ['opentui:runtime-module:*'],
  plugins: [
    createSolidTransformPlugin({
      moduleName: runtimeModuleIdForSpecifier('@opentui/solid'),
      resolvePath: (specifier) =>
        host.has(specifier) ? runtimeModuleIdForSpecifier(specifier) : null,
    }),
  ],
});
if (!result.success) throw new AggregateError(result.logs, 'The build failed.');
```

**Run:** I packed each result and installed it as `file:<path>.tgz`.

| Build                                             | Peers    | opencode 2.6.7                                     | opencode 2.5.1 |
| ------------------------------------------------- | -------- | -------------------------------------------------- | -------------- |
| The script above                                  | Optional | Draws and updates                                  | The same       |
| The Bun plugin with default options, bare imports | Optional | Load fails: `Cannot find package '@opentui/solid'` | The same       |
| The Bun plugin with default options, bare imports | Required | Loads with no error, and draws nothing             | The same       |
| No build, `src/tui.tsx`                           | Optional | Load fails: `Cannot find package 'react'`          | The same       |

**Run:** The same method also builds the source of this repo at `463ce8d`. I added `@opencode/plugin` and `@opencode/plugin/*` to `external`. opencode 2.6.7 loaded the 2 parts from the tarball with no error. I did not open a session, so I did not see the Sidebar draw from that build.

### Comparison with `scripts/build.ts`

| Point                   | The script above                                                | `scripts/build.ts`                                                  |
| ----------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------- |
| Runtime                 | bun only. On Node, `@opentui/solid/bun-plugin` throws an error. | Node                                                                |
| Import of the transform | A public export                                                 | A file that `@opentui/solid` does not export                        |
| Runtime-module id       | From a function of OpenTUI                                      | Written in `scripts/rewrite-imports.ts`                             |
| Output                  | One bundled file. A small library can go into the bundle.       | One file for each source file. Other packages stay as bare imports. |
| JSON import             | `Bun.build` puts the value into the bundle                      | `scripts/inline-json.ts`                                            |

The bundle is an advantage for the author kit. When the build puts the register function into `dist/tui.js`, the kit is only a dev dependency. Then opencode never installs the kit.

The id format is still internal to OpenTUI: a published `dist/tui.js` contains the id as text. Thus an author must test the tarball with each new opencode release.

**Read:** opencode also has 2 unreleased or preview hosts:

- `opencode-native` 0.1.0-preview.8 registers the same ids (`packages/cli-rs/crates/plugin/src/pipe/host.ts:33-41`).
- The Node build of the CLI does not register the ids (`packages/tui/src/plugin/runtime-plugin-support.node.ts`). npm has only `beta` and `dev` versions of `@opencode/cli-node-linux-x64`. I did not run this build.

## 4. Local development

**Read:** opencode finds a local TUI part in 2 ways:

- A folder in `.opencode/plugins/` or in `plugins/` of the global config folder. opencode loads it with no config entry (`packages/tui/src/plugin/discovery.ts`).
- A folder path in `plugins` of `cli.json` or `opencode.json`. The path must be a folder, not a file (`plugins.mdx:34`).

When the folder has a `package.json` with `name` and `exports`, opencode uses `exports`. Without them, it uses the file name `tui` in the root of the folder (`packages/plugin/src/host.ts`, `resolve`). This has a consequence for the template repo: with `"./tui": "./dist/tui.js"`, a config entry with the path of the repo loads the build, not the source.

**Run:** One opencode process had these 4 local Plugins. I changed a helper file in a `lib/` subfolder and measured the time until the screen showed the change.

| Local Plugin                                                        | First load | After a change of the source                                   |
| ------------------------------------------------------------------- | ---------- | -------------------------------------------------------------- |
| `.opencode/plugins/<name>/tui.tsx`                                  | Draws      | Reloads, 0.11 to 0.17 seconds                                  |
| `.opencode/plugins/<name>/tui.tsx` that re-exports an absolute path | Draws      | Reloads, 0.11 to 0.17 seconds                                  |
| A `cli.json` path to a repo with `"./tui": "./src/tui.tsx"`         | Draws      | Reloads, 0.11 seconds                                          |
| A `cli.json` path to a repo with `"./tui": "./dist/tui.js"`         | Draws      | Does not reload. It reloads 0.11 seconds after the build ends. |

- **Run:** The repos had `node_modules` with their own copies of `solid-js` and `@opentui/solid`. The Plugins still drew with the host copies.
- **Run:** After a syntax error, opencode showed a toast, and the old version continued to run. After the correction, the new version loaded.
- **Run:** A reload runs the cleanup and `setup` again. The counter of the changed Plugin started at 0, and the counters of the other Plugins continued.
- **Read:** opencode watches each local file that the entry imports, and it waits 100 ms after a change (`packages/tui/src/plugin/context.tsx`, `packages/plugin/src/source.bun.ts`). It does not watch files in `node_modules`.

For the template repo, the best form is thus a small file in the repo, `.opencode/plugins/<name>/tui.tsx`:

```tsx
export { default } from '../../../src/tui.tsx';
```

The author starts `opencode` in the repo and sees each saved change. `package.json` keeps `./dist/tui.js` for the publish. **Run:** I tested this relative path in a repo with `"./tui": "./dist/tui.js"`. The Plugin drew, and it reloaded within 1 second after a change of the source.

## 5. A package that has no final version

There are 2 different installs, and they have different limits:

- **The author install:** `npm install` or `bun install` in a copy of the template repo gets the author kit.
- **The opencode install:** opencode installs a finished Plugin, with the packages in its `dependencies`.

### The author install

**Run:** A test package had a `prepare` script that makes `dist/`. Git ignored `dist/`. The project had this package in `devDependencies`.

| Spec           | npm 11.21.3 | npm 12.2.3, no setting            | npm 12.2.3 with a setting      | bun 1.4.2                                                                 |
| -------------- | ----------- | --------------------------------- | ------------------------------ | ------------------------------------------------------------------------- |
| Tarball URL    | Works       | `EALLOWREMOTE`: the install stops | Works with `allow-remote=root` | Works                                                                     |
| Git with a tag | Works       | `EALLOWGIT`: the install stops    | Works with `allow-git=root`    | Installs with no `dist/`. The import fails without `trustedDependencies`. |

**Read:** `none` is the default of `allow-git` and `allow-remote` from npm 12 ([npm config definitions](https://github.com/npm/cli/blob/latest/workspaces/config/lib/definitions/definitions.js)). An `.npmrc` file in the template repo can give the setting.

I did not run a prerelease from the real npm registry in the author install. It is an ordinary registry package, so these limits do not apply.

### The opencode install

**Run:** The results are for an entry in `cli.json`.

| Spec                                                        | Result                                                                           |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `<name>@next`, which points to `1.0.0-beta.1`               | Draws                                                                            |
| Tarball URL                                                 | Draws. But `opencode plugin add` refuses it. The user must edit the config file. |
| Git, `dist/` in Git, no `build` or install script           | Draws                                                                            |
| Git, `dist/` in Git, and a `build` script                   | The install fails: `git dep preparation failed`                                  |
| Git, no `dist/`, and a `prepare` script                     | The install fails with the same error                                            |
| Git, no `dist/`, no script                                  | Draws nothing                                                                    |
| A Plugin with a tarball URL or `next` in its `dependencies` | Draws (only on 2.6.7)                                                            |
| A Plugin with a Git package that has a `build` script       | The install fails (only on 2.6.7)                                                |

The Git failure has a clear cause. **Read:** `pacote` 21.5.1 prepares a Git package when it has one of the scripts `postinstall`, `build`, `preinstall`, `install`, `prepack`, or `prepare` ([`lib/git.js:163-170`](https://github.com/npm/pacote/blob/v21.5.1/lib/git.js#L163-L170)). The error text shows that this step starts the `opencode` binary with npm flags:

```text
git dep preparation failed
ERRORS
  Unrecognized flag: --force in command opencode
```

Thus a Plugin repo with a `build` script does not install from a Git spec, also when `dist/` is in Git. The guide must not tell users to install from Git.

### Comparison

| Point                       | Prerelease on npm, dist-tag `next`                                | Git dependency                   | Tarball of a GitHub release                           |
| --------------------------- | ----------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------- |
| Author setting              | None                                                              | npm 12 and bun each need one     | npm 12 needs one                                      |
| `dist/`                     | In the package                                                    | Needs a script or `dist/` in Git | In the tarball                                        |
| opencode install            | Works, also with `opencode plugin add`                            | Fails with a `build` script      | Works, but only from a config file or as a dependency |
| Change to the final version | A range `^1.0.0-beta.1` also accepts `1.0.0`                      | Edit the spec                    | Edit the URL                                          |
| Cost                        | A public version that stays on npm. The first publish is by hand. | None                             | A GitHub release                                      |

A prerelease on npm is the best form. Notes:

- **Read:** `npm publish --tag next` gives the version the dist-tag `next` ([npm docs](https://docs.npmjs.com/adding-dist-tags-to-packages)). Without `--tag`, npm uses `latest`.
- **Read:** `@next` does not update by itself. `opencode plugin update` updates it (`plugins.mdx:110-117`).
- **Read:** The package must exist before `npm trust` can add a trusted publisher ([npm trust](https://github.com/npm/cli/blob/latest/docs/lib/content/commands/npm-trust.md)). Thus a person does the first publish by hand. `claude-tui` did the same for its version 1.0.0 (its `MEMORY.md`).
- A lockfile in the template repo pins the prerelease. After release 1.0.0, a change of the lockfile in the template repo is thus necessary.

A tarball of a GitHub release is the second choice, when no prerelease must be on npm. The template repo then needs `allow-remote=root` in `.npmrc`.

## 6. What a GitHub template repo copies

**Read:** GitHub says that a new repo from a template has "the same directory structure, branches, and files" ([Creating a template repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-template-repository)). By default, it copies only the default branch ([Creating a repository from a template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)).

| Item                                                 | Copied | Evidence                                                                                                             |
| ---------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------- |
| Files, also `.github/workflows/` and issue templates | Yes    | GitHub docs: files and folders                                                                                       |
| Other branches                                       | Option | GitHub docs: `Include all branches`                                                                                  |
| Commit history                                       | No     | GitHub docs: the new repo "starts with a single commit"                                                              |
| Files in Git LFS                                     | No     | GitHub docs: a template repo cannot include them                                                                     |
| Custom labels                                        | No     | `actions/typescript-action` has the labels `actions` and `npm`. The repos from it that I read do not have them.      |
| Rulesets                                             | No     | `actions/typescript-action` has the ruleset `Copilot Code Review`. None of these repos has it.                       |
| Secrets, variables, environments, branch protection  | No     | The docs list only files, folders, and branches. I did not test this, because only an owner can read these settings. |
| npm trusted publisher                                | No     | It is a setting of the npm package, not of the repo. It names one owner, one repo, and one workflow file.            |

The consequences for the template repo:

- The author must change `name` and `repository.url` in `package.json`. **Read:** `repository.url` must match the GitHub repo exactly, or the trusted publish fails ([npm trusted publishers](https://docs.npmjs.com/trusted-publishers)).
- The new repo gets the release workflow, but the workflow cannot publish before the setup of the trusted publisher.
- The guide must list the settings that the author makes by hand: the trusted publisher, and the optional branch rules and labels.

## 7. The full path of an author

1. Make a repo from the template repo. Change `name`, `repository.url`, and the Plugin id.
2. Run `bun install`.
3. Start `opencode` in the repo. The file in `.opencode/plugins/` loads `src/tui.tsx`, and each saved change reloads.
4. Run the build. It writes `dist/tui.js` with the `opentui:runtime-module:*` imports.
5. Run `npm pack`. Put `file:<absolute path>.tgz` in `plugins` of a test config, and look at the screen. This test finds the errors that a local folder hides.
6. Publish the first version by hand with `npm publish --access public`. A scoped package needs `--access public`.
7. Add the trusted publisher on npm for the repo and the workflow file. Select `npm publish` in **Allowed actions**. **Read:** the default permits only `npm stage publish`, and the setup expires when no publish succeeds in 2 days ([npm trusted publishers](https://docs.npmjs.com/trusted-publishers)).
8. Let the workflow build and publish each later version. It needs `id-token: write`, npm 11.5.1 or newer, and a GitHub-hosted runner.

The release workflow has 2 precedents. `opencode-skills-autocomplete` runs the build before `npm publish` in `.github/workflows/release.yml`. `claude-tui` publishes with OIDC, skips a version that npm already has, and waits until npm shows the new version.

## Not clear

- I did not test if npm also sets `latest` when the first version of a package has `--tag next`. I found no statement in the npm docs.
- I did not test a real GitHub release URL. A local HTTP server gave the tarball. A GitHub release URL redirects, and the test had no redirect.
- I did not find out if the copied workflows run on the first commit of a repo from a template.
- I ran the tests only on Linux x64.
