import type { NpmState } from './npm-state.ts';

// Decides what the job `publish` does. A second run of the job finds the version of the first run.
export function planPublish(packageName: string, state: NpmState): 'publish' | 'skip' {
  if (state === 'package-absent') {
    throw new Error(
      `The package ${packageName} is not on npm. The first publish is manual, because npm accepts a trusted publisher only for a package that exists.`,
    );
  }
  return state === 'version-found' ? 'skip' : 'publish';
}
