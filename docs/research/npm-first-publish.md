# The first npm publish of a new package with trusted publishing

<!-- cspell:ignore ctui ENEEDAUTH libnpmpublish npmjs sindresorhus srcset -->

Question: how does the first npm publish of `@a1exk-dev/opencode-status-sidebar` work with trusted publishing? Ticket: [How does the first npm publish of a new package work with trusted publishing?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/201).

I checked all sources on 2026-12-23. I published nothing, changed no setting, and logged in to nothing.

## Result

No. A workflow cannot do the first publish with trusted publishing, because npm accepts a trusted publisher only for a package that exists. A person, or a workflow with an npm token, must create the package first.

3 ways give a 1.0.0:

| Way | What creates the package                                                        | Who publishes 1.0.0                            | Provenance on 1.0.0 | Cost                                                     |
| --- | ------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------- | -------------------------------------------------------- |
| A   | A person publishes a placeholder, for example `0.0.0`                           | The workflow, with trusted publishing          | Yes                 | Our own placeholder is public before 1.0.0               |
| B   | The workflow stages 1.0.0 with a stage-only npm token. npm adds its placeholder | A person approves the staged version, with 2FA | Yes (inferred)      | A temporary token secret, and a different first workflow |
| C   | A person publishes 1.0.0 by hand. npm adds its placeholder                      | The person                                     | No                  | The first version has no provenance                      |

I recommend way A. It uses the same workflow for 1.0.0 and for each later version. Way B is the better one if the Operator wants no placeholder of our own.

The decision "nothing goes to npm before 1.0.0" needs a new look. Since October 2026, npm itself publishes a public `0.0.0-stage` placeholder before the first version of almost each new package. Thus no way keeps the package page empty until 1.0.0.

| Question                                               | Verdict                                                                                                       |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Can OIDC do the first publish?                         | NO. The package must exist before a person can add the trusted publisher.                                     |
| Does an unused trusted publisher expire?               | YES. It expires when no publish succeeds within 2 days.                                                       |
| Are the Node and npm versions of this repo sufficient? | YES. Node 26 brings npm 11.21.3.                                                                              |
| Do relative links and images in the README work?       | YES for Markdown links and `<img src>`. NO for `<source srcset>`. They go to the default branch on GitHub.    |
| Does a staged publish help?                            | YES. A person can examine the exact tarball before users get it. A prerelease is public, so it hides nothing. |

## Sources and versions

| Source                                                                                                                                                                                                    | Version                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [`npm/documentation`](https://github.com/npm/documentation/tree/c8e4e53), the source of docs.npmjs.com                                                                                                    | commit `c8e4e53` (2026-12-17)                                               |
| [`npm/cli`](https://github.com/npm/cli/tree/7acc377)                                                                                                                                                      | commit `7acc377`, npm 12.2.3 (`latest`), and the changelog of `release/v11` |
| [npm registry API docs](https://api-docs.npmjs.com/)                                                                                                                                                      | as served on 2026-12-23                                                     |
| [`github/docs`](https://github.com/github/docs), [`actions/setup-node`](https://github.com/actions/setup-node)                                                                                            | default branch, and `v7`                                                    |
| Public registry data of `@a1exk-dev/ctui`, `opencode-skills-autocomplete`, and other packages                                                                                                             | as served on 2026-12-23                                                     |
| Archived npm pages of [`execa`](https://web.archive.org/web/20250830074603/https://www.npmjs.com/package/execa) and [`zod`](https://web.archive.org/web/20251217024459/https://www.npmjs.com/package/zod) | 2025-08-30 and 2025-12-17                                                   |

## 1. The first publish

### Verified

- The API that adds a trusted publisher has the requirement "Package MUST exist" ([API docs](https://api-docs.npmjs.com/), `POST /-/package/{package}/trust`). The docs of [`npm trust`](https://github.com/npm/cli/blob/7acc377/docs/lib/content/commands/npm-trust.md) say the same.
- The token exchange is for one package: `/-/npm/v1/oidc/token/exchange/package/<name>`. When it fails, npm continues with a normal token, if there is one ([`lib/utils/oidc.js`](https://github.com/npm/cli/blob/7acc377/lib/utils/oidc.js)). With no token, the publish stops with `ENEEDAUTH` ([`lib/commands/publish.js`](https://github.com/npm/cli/blob/7acc377/lib/commands/publish.js)).
- The request [Allow publishing initial version with OIDC](https://github.com/npm/cli/issues/8544) is open.
- Since 2026-10-02, `npm stage publish` can create a new package, with a local session or with a granular access token ([GitHub changelog](https://github.blog/changelog/2026-10-02-npm-staged-publishing-now-supports-creating-new-packages/)). The changelog does not name OIDC as a way to do it. It says that trusted publishing comes "after package creation".
- When a person or a token stages a package that does not exist, npm publishes the placeholder `0.0.0-stage` ([staged publishing](https://docs.npmjs.com/staged-publishing)). The placeholder has a `package.json` and a README with the text "Temporary Holding Version".
- The placeholder also comes before a normal `npm publish`. `@a1exk-dev/ctui` has `0.0.0-stage` 99 seconds before `1.0.0`, and [its ticket](https://github.com/a1exk-dev/claude-tui/issues/381) records a plain `npm publish`. In a sample of 60 packages with a creation date after 2026-10-03, 59 have the placeholder. The npm docs do not tell about this case.
- While a new package waits for approval, the placeholder has the `latest` tag. An example is `dsh-purge`.
- A first version can have provenance without trusted publishing. `contextual-markdown@1.0.0` came from a GitHub workflow with a token, and it has a provenance attestation.

### What the 2 sibling repos show

- `opencode-skills-autocomplete`: `0.0.0` on 2026-09-27, then `0.1.0` through OIDC with provenance on 2026-09-28. The registry no longer has `0.0.0`. This is way A.
- `@a1exk-dev/ctui`: `1.0.0` by hand on 2026-10-20 with no provenance, then `1.0.1` through OIDC 34 minutes later. This is way C.

### Inferred

- A stage-only token for way B needs write access to the scope `@a1exk-dev`, because the package does not exist when a person makes the token. The API docs say only that the publisher "must be allowed to create the package name".
- A staged 1.0.0 keeps its provenance after the approval. The npm source adds the attestation to the staged upload in the same way as to a normal publish. I found no published package that proves it.

A direct publish with a token that bypasses 2FA is not a good way. npm stops it soon: the [changelog of 2026-12-14](https://github.blog/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/) gives 2027-02-28 as the target, and [the token docs](https://docs.npmjs.com/about-access-tokens) give January 2027.

## 2. The steps of a person

These are the steps for way A. The account needs 2FA and publish rights for the scope `@a1exk-dev`.

1. Merge the release workflow into the default branch. The docs say that the workflow file must exist in `.github/workflows/`.
2. Publish the placeholder from a folder that has only a small `package.json` and a README:

   ```sh
   npm login
   npm publish --access public
   ```

3. Open the package on npmjs.com, then **Settings**, then **Trusted Publisher**, then **GitHub Actions**. Fill in these fields. Each field is case-sensitive:

   | Field                | Value                                                                                            |
   | -------------------- | ------------------------------------------------------------------------------------------------ |
   | Organization or user | `a1exk-dev`                                                                                      |
   | Repository           | `opencode-status-sidebar`                                                                        |
   | Workflow filename    | The filename only, for example `release.yml`                                                     |
   | Environment name     | Empty, or the GitHub environment of the publish job                                              |
   | Allowed actions      | `npm publish` for a direct publish. Only `npm stage publish` when a person approves each version |

4. Merge the release pull request within 2 days of step 3.
5. After 1.0.0 is on npm, select **Require two-factor authentication and disallow tokens** in **Settings**, **Publishing access**. Trusted publishing continues to work with this setting.

This command replaces the website in step 3. It needs npm 11.15.0 or later:

```sh
npm trust github @a1exk-dev/opencode-status-sidebar \
  --repo a1exk-dev/opencode-status-sidebar --file release.yml --allow-publish
```

Facts about the trusted publisher ([docs](https://docs.npmjs.com/trusted-publishers)):

- A new trusted publisher "must complete its first successful publish within 2 days". After that, a person must delete it and create a new one. The docs have this rule since 2026-10-06, only in the tab "Multiple trusted publishers".
- npm does not examine the fields when a person saves them. A mistake shows only at the publish.
- npm compares the workflow that started the run, not a workflow that the first one calls.
- The docs disagree about the number of trusted publishers. The website docs have one tab with "up to 10" and one tab with "only one". The `npm trust` docs say one.

For way C, a person runs `npm publish --access public` at the release tag. If `package.json` has `publishConfig.provenance: true`, the person must add `--provenance=false`, because provenance needs a CI provider.

A version number works one time. After an unpublish, nobody can use that version again. After an unpublish of all versions, the package accepts no new version for 24 hours ([unpublish policy](https://docs.npmjs.com/policies/unpublish)). Thus the placeholder must not be `1.0.0`, and it must stay on npm until 1.0.0 is there.

## 3. Versions, permissions, and fields

| Need                        | Value                                              | This repo                                                                 |
| --------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------- |
| npm for trusted publishing  | 11.5.1 or later                                    | `.node-version` is `26`. Node 26.15.1 brings npm 11.21.3                  |
| npm for `stage` and `trust` | 11.15.0 or later                                   | OK                                                                        |
| Node for trusted publishing | 22.14.0 or later                                   | OK                                                                        |
| npm for provenance          | 9.5.0 or later                                     | OK                                                                        |
| Runner                      | GitHub-hosted. A self-hosted runner does not work. | Use `ubuntu-latest`                                                       |
| Workflow permissions        | `id-token: write` and `contents: read`             | The job that makes the tag and the GitHub release needs `contents: write` |
| Repo                        | Public, for provenance                             | OK, public                                                                |
| `name`, `version`           | The version must be new                            | `version` is `0.0.0` until the release                                    |
| `repository.url`            | Must match the GitHub repo, with the same case     | OK                                                                        |
| `private`                   | Must not be `true`                                 | OK, not there                                                             |
| `publishConfig.access`      | `public`, or `--access public`                     | Not there. Add it                                                         |

The Node versions are from the [Node release index](https://nodejs.org/dist/index.json). The other values are from [trusted publishing](https://docs.npmjs.com/trusted-publishers), [staged publishing](https://docs.npmjs.com/staged-publishing), and [provenance](https://docs.npmjs.com/generating-provenance-statements).

- With trusted publishing, npm makes the provenance without `--provenance`, when the repo and the package are public. The flag does no harm.
- `publishConfig.provenance: true` is optional. With it, a publish that cannot make provenance fails. Without it, npm can publish with no provenance and give no error.
- A new package with provenance needs `access` set to `public`. Else npm stops with "Can't generate provenance for new or private package" ([`libnpmpublish`](https://github.com/npm/cli/blob/7acc377/workspaces/libnpmpublish/lib/publish.js)).
- The workflow needs no `NODE_AUTH_TOKEN`. The `ctui` workflow publishes with `actions/setup-node@v7`, `registry-url`, and no token.
- The `npm install --global npm@^11.5.1` step of the `ctui` workflow is not necessary with Node 26.

These are the changes to `package.json`:

```diff
+  "publishConfig": {
+    "access": "public",
+    "provenance": true
+  },
```

## 4. The README on the npm page

npmjs.com refused my automated page loads (HTTP 403). Thus I compared archived npm pages with their source. The `readme.md` in the `execa@9.6.0` package is the same as the file at the tag `v9.6.0`.

| In the README                                            | On the npm page                                                            | Works |
| -------------------------------------------------------- | -------------------------------------------------------------------------- | ----- |
| `[…](docs/bash.md)`                                      | `https://github.com/sindresorhus/execa/blob/HEAD/docs/bash.md`             | Yes   |
| `[…](docs/windows.md#shebang)`                           | `https://github.com/sindresorhus/execa/blob/HEAD/docs/windows.md#shebang`  | Yes   |
| `<img src="media/logo.svg">`                             | `https://raw.githubusercontent.com/sindresorhus/execa/HEAD/media/logo.svg` | Yes   |
| `<source srcset="media/logo_dark.svg">` in a `<picture>` | `media/logo_dark.svg`, not changed                                         | No    |
| `#features`                                              | `#features`                                                                | Yes   |

The page of `zod` shows the same change for `<img src="logo.svg">`.

- npm uses `repository` in `package.json` to make the URLs.
- The files do not need to be in the npm package. `execa@9.6.0` ships no `docs/` and no `media/`.
- `HEAD` is the default branch, which is `main` here. The `docs/` pages and the images must be on `main` when 1.0.0 goes to npm. A file that we move later breaks the link on the page of each old version.
- For a dark and a light image, use absolute `https://raw.githubusercontent.com/…` URLs in `srcset`.
- `ctui` uses absolute URLs for all its images and docs links. This is safe, but the npm page does not need it.
- npm renders the README with the GitHub API, and it updates the README only with a new version ([README docs](https://docs.npmjs.com/about-package-readme-files)).

I inferred that a Markdown image `![…](docs/x.png)` changes in the same way as `<img src>`, because Markdown makes the same HTML element. The 2 pages have no such image with a relative path.

## 5. Checks before users get the package

| Check                                    | What is public                                    | What a person can examine                                          |
| ---------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| `npm pack`, then a local install         | Nothing                                           | The files and the install                                          |
| `npm publish --dry-run`                  | Nothing                                           | The list of files, the version, and the tag                        |
| `npm stage publish`                      | Only the version `0.0.0-stage`, for a new package | The exact tarball, with `npm stage download` or on npmjs.com       |
| `npm publish --tag next` of `1.0.0-rc.1` | The full prerelease                               | The npm page, the README, and an install by name from the registry |

- **Staged:** it helps. A workflow can stage with OIDC, but only a person can approve or reject, with 2FA. Users get nothing before the approval. A person can install the downloaded tarball, but not the package by name.
- **Staged, after a reject:** the `npm stage` docs say that a person can stage the same version again after a reject. Thus a bad 1.0.0 costs no version number.
- **Prerelease:** it hides nothing, and it uses up its version number. It is the only check that shows the real npm page and an install by name. `npm publish` stops when a prerelease has no `--tag`.

The strongest check with trusted publishing is a trusted publisher that allows only `npm stage publish`. npm recommends this. Then the release workflow cannot wait for the version on npm, because a person must approve it first.

## Old claims that I checked

| Claim                                                     | Source                                     | Now                                    |
| --------------------------------------------------------- | ------------------------------------------ | -------------------------------------- |
| A new trusted publisher expires after 2 days              | `claude-tui` issue 382                     | True                                   |
| The npm name needs a one-off `0.0.0` publish              | `opencode-skills-autocomplete` `MEMORY.md` | One way of 3                           |
| The workflow field is `.github/workflows/release.yml`     | `opencode-skills-autocomplete` `MEMORY.md` | False. The docs want the filename only |
| `--provenance` is necessary                               | `opencode-skills-autocomplete` workflow    | False with trusted publishing          |
| `publishConfig.provenance: true` blocks a publish by hand | `claude-tui` issue 381                     | True. Use `--provenance=false`         |

## Not verified

- If a successful `npm stage publish` stops the 2 days, or only an approved version does. The docs say "first successful publish". Approve the version within the 2 days to be safe.
- The current pages of npmjs.com, and the settings form behind the login. The README facts are from pages of 2025.
- If the page of a staged version shows the README.
- If npm gives the `latest` tag to a first version that has `--tag next`.
- If a person can add a trusted publisher while the package has only the npm placeholder. The rule "Package MUST exist" and the changelog suggest it.
