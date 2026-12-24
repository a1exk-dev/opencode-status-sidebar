import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import packageJson from '../package.json' with { type: 'json' };
import { errorAnnotation } from './annotation.ts';
import { checkRelease } from './release-check.ts';
import { findSourceBranchError } from './source-branch.ts';

const headRef = process.env.HEAD_REF ?? '';
const branchError = findSourceBranchError({
  headRef,
  headRepo: process.env.HEAD_REPO ?? '',
  repo: process.env.GITHUB_REPOSITORY ?? '',
});

const result =
  branchError === undefined
    ? checkRelease({
        headRef,
        packageVersion: packageJson.version,
        changelog: readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'),
        tags: execFileSync('git', ['tag', '--list'], { encoding: 'utf8' }).split('\n'),
        mergeCommitTags: [],
      })
    : { errors: [branchError] };

if ('errors' in result) {
  for (const error of result.errors) {
    process.stdout.write(`${errorAnnotation(error)}\n`);
  }
  process.exitCode = 1;
} else {
  process.stdout.write(`${headRef} can merge into main as version ${result.version}.\n`);
}
