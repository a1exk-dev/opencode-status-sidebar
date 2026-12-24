import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import packageJson from '../package.json' with { type: 'json' };
import type { ReleaseFiles } from './release-check.ts';

// Reads the values of the version check that `source-branch` and `release` share.
export function readReleaseFiles(): Pick<ReleaseFiles, 'packageVersion' | 'changelog' | 'tags'> {
  return {
    packageVersion: packageJson.version,
    changelog: readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'),
    tags: execFileSync('git', ['tag', '--list'], { encoding: 'utf8' }).split('\n'),
  };
}
