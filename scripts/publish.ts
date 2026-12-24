// Publishes the built package to npm and waits until npm shows the version.
// The release workflow runs this script on the tag of the release, after the build.
import { execFileSync } from 'node:child_process';
import packageJson from '../package.json' with { type: 'json' };
import { runJob } from './job.ts';
import { readNpmState } from './npm-state.ts';
import { planPublish } from './publish-plan.ts';
import { publishVersion } from './publish-version.ts';
import { readEnv } from './read-env.ts';

const REQUEST_TIMEOUT_MS = 30_000;
const PUBLISH_TIMEOUT_MS = 300_000;
const SUCCESS_TIMEOUT_MS = 600_000;
// npm can take some minutes to show a version that it accepted.
const ERROR_TIMEOUT_MS = 180_000;
const RETRY_MS = 10_000;

const { name } = packageJson;

async function readState(version: string) {
  // npm caches its answer for 5 minutes for each URL. The query makes each URL new.
  const url = `https://registry.npmjs.org/${name.replace('/', '%2f')}?time=${Date.now()}`;
  try {
    const response = await fetch(url, {
      // The short form that `npm install` reads.
      headers: { accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return readNpmState({ status: response.status, body: await response.text() }, version);
  } catch (error) {
    // `fetch` gives only "fetch failed" and puts the network error in `cause`.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
    throw new Error(`The request to ${url} failed: ${String(cause)}`, { cause: error });
  }
}

function runNpmPublish(target: string): void {
  try {
    // The log shows the output of npm at once, also the npm error.
    execFileSync('npm', ['publish'], { stdio: 'inherit', timeout: PUBLISH_TIMEOUT_MS });
  } catch (error) {
    process.stdout.write(
      `npm publish failed. The job waits up to ${ERROR_TIMEOUT_MS / 1000} seconds, because npm can already have ${target}.\n`,
    );
    throw error;
  }
  process.stdout.write(`Published ${target}. The job waits until npm shows this version.\n`);
}

async function publish(): Promise<void> {
  const version = readEnv('VERSION');
  const target = `${name}@${version}`;

  if (planPublish(name, await readState(version)) === 'skip') {
    process.stdout.write(`npm already has ${target}. The job publishes nothing.\n`);
    return;
  }
  await publishVersion({
    target,
    publish: () => runNpmPublish(target),
    readState: () => readState(version),
    successTimeoutMs: SUCCESS_TIMEOUT_MS,
    errorTimeoutMs: ERROR_TIMEOUT_MS,
    retryMs: RETRY_MS,
  });
  process.stdout.write(`npm shows ${target}.\n`);
}

await runJob(publish);
