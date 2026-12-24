// Publishes the built package to npm and waits until npm shows the version.
// The release workflow runs this script on the tag of the release, after the build.
import { execFileSync } from 'node:child_process';
import packageJson from '../package.json' with { type: 'json' };
import { errorAnnotation } from './annotation.ts';
import { readNpmState } from './npm-state.ts';
import { planPublish, waitForVersion } from './publish-plan.ts';

const REQUEST_TIMEOUT_MS = 30_000;
const PUBLISH_TIMEOUT_MS = 300_000;
const WAIT_TIMEOUT_MS = 600_000;
const RETRY_MS = 10_000;

const { name } = packageJson;

async function readState(version: string) {
  const url = `https://registry.npmjs.org/${name.replace('/', '%2f')}`;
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

async function publish(): Promise<void> {
  const version = process.env.VERSION;
  if (version === undefined || version === '') {
    throw new Error('The environment variable VERSION is absent.');
  }
  const target = `${name}@${version}`;

  if (planPublish(name, await readState(version)) === 'skip') {
    process.stdout.write(`npm already has ${target}. The job publishes nothing.\n`);
    return;
  }
  execFileSync('npm', ['publish'], { stdio: 'inherit', timeout: PUBLISH_TIMEOUT_MS });
  process.stdout.write(`Published ${target}. The job waits until npm shows this version.\n`);
  await waitForVersion({
    target,
    readState: () => readState(version),
    timeoutMs: WAIT_TIMEOUT_MS,
    retryMs: RETRY_MS,
  });
  process.stdout.write(`npm shows ${target}.\n`);
}

try {
  await publish();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stdout.write(`${errorAnnotation(message)}\n`);
  process.exitCode = 1;
}
