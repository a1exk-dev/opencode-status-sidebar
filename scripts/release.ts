// Makes the tag and the GitHub Release of a version, or only the part that is absent.
// The release workflow runs this script after a pull request merges into main.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { failJob, runJob } from './job.ts';
import { readEnv } from './read-env.ts';
import { checkRelease } from './release-check.ts';
import { readReleaseInput } from './release-input.ts';
import { findAbsentParts } from './release-parts.ts';
import { tagOf } from './version.ts';

// When a command fails, the message of its error also has its stderr.
const run = (command: string, args: Array<string>, input?: string) =>
  execFileSync(command, args, { encoding: 'utf8', input });

function release(): void {
  const mergeSha = readEnv('MERGE_SHA');
  const outputFile = readEnv('GITHUB_OUTPUT');
  const mergeCommitTags = run('git', ['tag', '--points-at', mergeSha]).split('\n');

  const result = checkRelease({
    headRef: readEnv('HEAD_REF'),
    ...readReleaseInput(),
    mergeCommitTags,
  });
  if ('errors' in result) {
    failJob(result.errors);
    return;
  }

  const { version, text } = result;
  const tag = tagOf(version);
  // `gh release view` has the same exit code for an absent release and a network error, so read the list.
  const releaseTags = run('gh', [
    'api',
    'repos/{owner}/{repo}/releases',
    '--paginate',
    '--jq',
    '.[] | select(.draft | not) | .tag_name',
  ]).split('\n');
  const absent = findAbsentParts(version, { mergeCommitTags, releaseTags });

  if (absent.tag) {
    // Git pushes the tag, because the API can refuse a commit that changes a workflow file.
    run('git', ['push', 'origin', `${mergeSha}:refs/tags/${tag}`]);
  }
  process.stdout.write(`${absent.tag ? 'Made' : 'Found'} the tag ${tag} on ${mergeSha}.\n`);

  if (absent.release) {
    run(
      'gh',
      ['release', 'create', tag, '--verify-tag', '--title', tag, '--notes-file', '-'],
      text,
    );
  }
  process.stdout.write(`${absent.release ? 'Made' : 'Found'} the GitHub Release ${tag}.\n`);

  appendFileSync(outputFile, `version=${version}\n`);
}

await runJob(release);
