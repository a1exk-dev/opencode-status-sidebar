import { waitForVersion } from './wait-for-version.ts';
import type { WaitOptions } from './wait-for-version.ts';

export interface PublishOptions extends Omit<WaitOptions, 'timeoutMs'> {
  publish: () => void;
  successTimeoutMs: number;
  errorTimeoutMs: number;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

// A failed publish does not show that the version is absent. The connection can stop after the
// upload, or npm refuses a version that an earlier run published. Thus npm decides the result.
export async function publishVersion({
  publish,
  successTimeoutMs,
  errorTimeoutMs,
  ...wait
}: PublishOptions): Promise<void> {
  try {
    publish();
  } catch (publishError) {
    try {
      await waitForVersion({ ...wait, timeoutMs: errorTimeoutMs });
    } catch (waitError) {
      throw new Error(`${messageOf(publishError)}. ${messageOf(waitError)}`, {
        cause: waitError,
      });
    }
    return;
  }
  await waitForVersion({ ...wait, timeoutMs: successTimeoutMs });
}
