// Opens the back-merge pull request from main into develop, or reuses an open one.
// The back-merge workflow runs this script after a pull request merges into main.
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
import { errorAnnotation } from './annotation.ts';
import { conflictError, mergeDecision, parseMergeable } from './back-merge.ts';
import type { MergeDecision } from './back-merge.ts';

const MAX_TRIES = 10;
const RETRY_MS = 6000;
const TITLE = 'chore: merge main into develop';

const gh = (...args: Array<string>) => execFileSync('gh', args, { encoding: 'utf8' }).trim();

const openNumber = gh(
  'pr',
  'list',
  '--base',
  'develop',
  '--head',
  'main',
  '--state',
  'open',
  '--json',
  'number',
  '--jq',
  '.[0].number',
);
let pr: number;
if (openNumber === '') {
  const url = gh(
    'pr',
    'create',
    '--base',
    'develop',
    '--head',
    'main',
    '--title',
    TITLE,
    '--body',
    'Merges main into develop, so that develop has the release and hotfix commits.',
  );
  pr = Number(url.split('/').at(-1));
  process.stdout.write(`Opened the back-merge pull request #${pr}.\n`);
} else {
  pr = Number(openNumber);
  process.stdout.write(`Reused the open back-merge pull request #${pr}.\n`);
}

let decision: MergeDecision = 'wait';
for (let tries = 1; tries <= MAX_TRIES && decision === 'wait'; tries++) {
  if (tries > 1) {
    await setTimeout(RETRY_MS);
  }
  const mergeable = gh('pr', 'view', String(pr), '--json', 'mergeable', '--jq', '.mergeable');
  decision = mergeDecision(parseMergeable(mergeable));
}

if (decision === 'wait') {
  process.stdout.write(
    `${errorAnnotation(`GitHub did not compute the mergeability of pull request #${pr}. Run the job again.`)}\n`,
  );
  process.exitCode = 1;
} else if (decision === 'conflict') {
  process.stdout.write(`${conflictError(pr)}\n`);
  process.exitCode = 1;
} else {
  gh('pr', 'merge', String(pr), '--auto', '--merge', '--subject', `${TITLE} (#${pr})`);
  process.stdout.write(`Auto-merge is on for pull request #${pr}.\n`);
}
