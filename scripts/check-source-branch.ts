import { errorAnnotation } from './annotation.ts';
import { findSourceBranchError } from './source-branch.ts';

const headRef = process.env.HEAD_REF ?? '';
const error = findSourceBranchError({
  headRef,
  headRepo: process.env.HEAD_REPO ?? '',
  repo: process.env.GITHUB_REPOSITORY ?? '',
});

if (error === undefined) {
  process.stdout.write(`${headRef} can merge into main.\n`);
} else {
  process.stdout.write(`${errorAnnotation(error)}\n`);
  process.exitCode = 1;
}
