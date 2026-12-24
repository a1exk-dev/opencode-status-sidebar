import { setTimeout } from 'node:timers/promises';
import type { NpmState } from './npm-state.ts';

export interface WaitOptions {
  // The package and the version, in the form `<name>@<version>`.
  target: string;
  readState: () => Promise<NpmState>;
  timeoutMs: number;
  retryMs: number;
}

// The publish is complete at this point, so an npm error does not end the wait before the time limit.
export async function waitForVersion({
  target,
  readState,
  timeoutMs,
  retryMs,
}: WaitOptions): Promise<void> {
  const end = Date.now() + timeoutMs;
  let lastError = '';
  while (Date.now() < end) {
    try {
      if ((await readState()) === 'version-found') {
        return;
      }
      lastError = '';
    } catch (error) {
      lastError = ` The last error: ${error instanceof Error ? error.message : String(error)}`;
    }
    await setTimeout(retryMs);
  }
  throw new Error(`npm did not show ${target} in ${timeoutMs / 1000} seconds.${lastError}`);
}
