# Releasing

[Back to the docs index](../../README.md#docs)

This page tells a maintainer how to release a version, and what to do when a job of the release fails. The Operator is the owner of this repo, who controls the project and its agents.

A merge into `main` releases the version. It starts 2 workflows, and each of them can fail without the other:

| Workflow     | Job          | What it does                                                                    |
| ------------ | ------------ | ------------------------------------------------------------------------------- |
| `release`    | `release`    | Makes the tag `vX.Y.Z` and the GitHub Release with the changelog entry.         |
| `release`    | `publish`    | Starts after the job `release` passes. Builds the tag and publishes it to npm.  |
| `back-merge` | `back-merge` | Opens the pull request from `main` into `develop`, and turns on its auto-merge. |

The development guide gives the details of the [release workflow](development.md#release-workflow) and the [version check](development.md#version-check).

These 2 releases need more work on npm:

- **1.0.0:** also do the steps of [the first publish](#the-first-publish).
- **The release after 1.0.0:** before step 6, [add the trusted publisher](#the-trusted-publisher).

## Release a version

There is no script that prepares a release. An agent can do steps 1 and 2 with the skill `semver`, and step 4 with the skill `common-changelog`.

1. Start the release branch from `develop`:

   ```sh
   git fetch origin
   git switch --no-track -c release/X.Y.Z origin/develop
   ```

   For a hotfix, start `hotfix/<name>` from `origin/main`. The version of a hotfix is the last tag plus 1 patch.

2. Change `version` in `package.json` to `X.Y.Z`.
3. Make the [images of the README](development.md#images-of-the-readme) again. Examine the 2 images and commit them:

   ```sh
   bun run images
   ```

4. Write the changelog entry at the top of `CHANGELOG.md`, with the heading `## [X.Y.Z] - YYYY-MM-DD`. Leave no `Unreleased` section above it. Use no relative links, because the GitHub Release shows the same text.
5. Push the branch, and open the pull request into `main`. Then do the [checks before the merge](development.md#checks-before-and-after-a-release), and write the results in the pull request:

   ```sh
   git push -u origin HEAD
   gh pr create --base main
   ```

6. The Operator reads the results and merges the pull request into `main` with a merge commit. Pull requests into `main` get no auto-merge.
7. Wait for the workflows `release` and `back-merge`. Then do the [checks after the publish](development.md#after-the-publish).

## The first publish

npm accepts a trusted publisher only for a package that exists. Thus the Operator publishes 1.0.0 by hand, and the first run of the job `publish` fails. This is the expected result. The error says that the package is not on npm.

After the merge of 1.0.0 into `main`, the Operator does these steps:

1. Make sure that the job `release` passed, because the next steps need its tag.
2. Set the default branch of the repo on GitHub to `main`. `CONTRIBUTING.md` and `AGENTS.md` already name `main`, but the setting on GitHub changes only in this step. npm uses the default branch for the relative links and the images of the README.
3. Get the tag, in a clone with no changed files:

   ```sh
   git fetch origin --tags
   ```

CAUTION: Publish only from the tag `v1.0.0`. You cannot publish the same version again with different contents.

4. Build the tag and publish it:

   ```sh
   git checkout v1.0.0
   bun install --frozen-lockfile
   bun run build
   npm login
   npm publish --provenance=false
   ```

5. Wait until npm shows the version. This can take some minutes:

   ```sh
   npm view @a1exk-dev/opencode-status-sidebar version
   ```

6. Run the job `publish` again, as [Run a failed job again](#run-a-failed-job-again) tells you. The job finds the version on npm, publishes nothing, and passes.

If the build of `v1.0.0` fails, you cannot publish 1.0.0. Do these steps:

1. Release the hotfix 1.0.1, as [Release a version](#release-a-version) tells you. Its job `publish` also fails, because the package is still not on npm.
2. Do the steps of this section with the tag `v1.0.1` in place of `v1.0.0`.

The trusted publisher then goes before the release after 1.0.1.

The version of the first publish has no provenance, because npm makes the provenance only in a CI workflow. `--provenance=false` replaces the value `true` of `publishConfig` in `package.json`.

## The trusted publisher

The trusted publisher lets the job `publish` publish to npm without a token. The Operator adds it one time, directly before the release after the first publish.

On npm, open the settings of the package `@a1exk-dev/opencode-status-sidebar`. In the section for trusted publishing, select GitHub Actions and fill in these fields:

| Field                | Value                                                     |
| -------------------- | --------------------------------------------------------- |
| Organization or user | `a1exk-dev`                                               |
| Repository           | `opencode-status-sidebar`                                 |
| Workflow filename    | `release.yml`, with no path                               |
| Environment name     | Leave it empty. The job `publish` uses no environment.    |
| Allowed actions      | Permit `npm publish`. By default, npm does not permit it. |

The trusted publisher has these limits:

- **Allowed actions:** by default, a new trusted publisher permits only `npm stage publish`. The job `publish` runs `npm publish`, so it fails with the default value.
- **2 days:** a new trusted publisher expires when it has no successful publish in 2 days. After the first successful publish, this limit does not apply.
- **No check of the fields:** npm does not examine the fields when you save them. An incorrect field shows only as a failure of the job `publish`.
- **No changes:** you cannot change a trusted publisher. To correct a field or to replace an expired trusted publisher, delete it and add a new one.
- **File name:** do not change the name of `.github/workflows/release.yml`, and do not move the job `publish` to a different file.

The [npm docs about trusted publishers](https://docs.npmjs.com/trusted-publishers) give all details.

## Correct a failed job

Open the failed run in the `Actions` tab of the repo, and read the error of the job. Then find the job below.

### Run a failed job again

In the failed run, select "Re-run jobs" and then "Re-run failed jobs". You can also use `gh`:

```sh
gh run list --workflow release.yml --limit 5
gh run rerun <run-id> --failed
```

For `back-merge`, use `back-merge.yml` in the first command.

A second run of `release` or `publish` is safe, because each job skips the parts that exist. The second run uses the same merge commit, so it cannot use a later correction. GitHub permits a second run for 30 days after the first run.

### The job `release` fails

While this job fails, the job `publish` does not start. "Re-run failed jobs" also starts `publish` after `release` passes.

| Cause                                                   | What you do                                                                                                                       |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A temporary failure, for example a network error        | Run the job again. It makes only the part that is absent: the tag, the GitHub Release, or the two.                                |
| The error names an incorrect version or changelog entry | Do not run the job again, because the merge commit does not change. Release a correction, as the steps below tell you.            |
| A newer version already has a tag                       | Do not run the job again, because the version is lower than the last tag. The newer version also has the changes of this version. |

To release a correction, do these steps:

1. Wait until the back-merge brings `main` into `develop`.
2. Delete the old local release branch, and start a new release branch from `develop`. The failed version has no tag, so you can use the same version again when it is higher than the last tag.
3. Correct the version or the changelog entry that the error names.
4. Continue with step 5 of [Release a version](#release-a-version). The merge starts a new run, and the old run stays red.

A hotfix branch is correct here only when the version is the last tag plus 1 patch.

### The job `publish` fails

At this point, the tag and the GitHub Release exist. Do not move or delete the tag.

A failed `npm publish` does not always fail the job, because npm can already have the version. The job asks npm for the version for up to 3 minutes. If npm shows the version, the job passes. Else the job fails, and its log shows the npm error.

| Cause                                                                                           | What you do                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The package is not on npm                                                                       | This is the expected result for 1.0.0. Do the steps of [the first publish](#the-first-publish).                                                                                                                                                                                                                  |
| npm refuses the login or the permission in `npm publish`                                        | Examine each field and each limit of [the trusted publisher](#the-trusted-publisher). When a field is incorrect or the trusted publisher expired, delete the trusted publisher and add a new one. Then run the job again.                                                                                        |
| npm did not show the version in 600 seconds                                                     | The publish itself is complete. Wait until `npm view @a1exk-dev/opencode-status-sidebar@X.Y.Z version` gives the version. Then run the job again. It publishes nothing and passes.                                                                                                                               |
| `npm publish` fails because the version exists, and npm did not show the version in 180 seconds | An earlier run published the version. Wait until the `npm view` command of the row above gives the version. Then run the job again. It publishes nothing and passes.                                                                                                                                             |
| A temporary npm or network error                                                                | Run the job again.                                                                                                                                                                                                                                                                                               |
| The build fails, or the contents of the tag are incorrect                                       | When a second run gives the same error, release a hotfix. The job always builds the tag, so a correction needs a new version. The incorrect version keeps its tag and its GitHub Release. If the package is not on npm, also do the steps of [the first publish](#the-first-publish) with the tag of the hotfix. |

### The job `back-merge` fails

This failure does not stop the publish. Correct it before the next release, so that `develop` has the commits of this release.

| Cause                                                      | What you do                                                                  |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| GitHub did not compute the mergeability                    | Run the job again. It uses the open pull request again.                      |
| A temporary failure, for example a network error           | Run the job again.                                                           |
| The pull request from `main` into `develop` has a conflict | Do not run the job again. Correct the conflict, as the steps below tell you. |

An agent can correct the conflict with the skill `semver`. The skill uses the branch name `bugfix/back-merge-vX.Y.Z`, and it asks the Operator before it pushes the correction. To correct the conflict by hand, do these steps:

1. Make a branch from `develop` and merge `main` into it:

   ```sh
   git fetch origin
   git switch --no-track -c bugfix/back-merge origin/develop
   git merge origin/main
   ```

2. Correct each file with a conflict, and keep the changes of the two sides. Then commit the merge.
3. Push the branch, and open a pull request into `develop`:

   ```sh
   git push -u origin bugfix/back-merge
   gh pr create --base develop
   ```

4. The workflow `auto-merge` turns on a squash merge for this pull request. Wait until this workflow ends, and then turn off the auto-merge:

   ```sh
   gh pr merge <number> --disable-auto
   ```

CAUTION: Merge this pull request only with a merge commit. A squash merge loses the history of `main`, and you cannot undo it.

5. When the checks pass, merge the pull request:

   ```sh
   gh pr merge <number> --merge
   ```

6. If the pull request from `main` into `develop` is still open, close it. The failed run stays red. Do not run it again, because `develop` now has all commits of `main`.
