import { failJob } from './job.ts';
import { checkRelease } from './release-check.ts';
import { readReleaseInput } from './release-input.ts';
import { findSourceBranchError } from './source-branch.ts';

const headRef = process.env.HEAD_REF ?? '';
const branchError = findSourceBranchError({
  headRef,
  headRepo: process.env.HEAD_REPO ?? '',
  repo: process.env.GITHUB_REPOSITORY ?? '',
});

const result =
  branchError === undefined
    ? checkRelease({ headRef, ...readReleaseInput(), mergeCommitTags: [] })
    : { errors: [branchError] };

if ('errors' in result) {
  failJob(result.errors);
} else {
  process.stdout.write(`${headRef} can merge into main as version ${result.version}.\n`);
}
