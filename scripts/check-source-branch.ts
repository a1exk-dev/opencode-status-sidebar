import { errorAnnotation } from './annotation.ts';
import { checkRelease } from './release-check.ts';
import { readReleaseFiles } from './release-files.ts';
import { findSourceBranchError } from './source-branch.ts';

const headRef = process.env.HEAD_REF ?? '';
const branchError = findSourceBranchError({
  headRef,
  headRepo: process.env.HEAD_REPO ?? '',
  repo: process.env.GITHUB_REPOSITORY ?? '',
});

const result =
  branchError === undefined
    ? checkRelease({ headRef, ...readReleaseFiles(), mergeCommitTags: [] })
    : { errors: [branchError] };

if ('errors' in result) {
  for (const error of result.errors) {
    process.stdout.write(`${errorAnnotation(error)}\n`);
  }
  process.exitCode = 1;
} else {
  process.stdout.write(`${headRef} can merge into main as version ${result.version}.\n`);
}
