import { afterEach, beforeEach, vi } from 'vitest';

// The home folder of the user in the tests.
export const HOME = '/home/al';

// Gives the process the default folders of opencode below `HOME` for each test of the file or of the `describe` block.
export function stubOpencodeEnv(): void {
  beforeEach(() => {
    vi.stubEnv('HOME', HOME);
    vi.stubEnv('OPENCODE_CONFIG_DIR', undefined);
    vi.stubEnv('XDG_CONFIG_HOME', undefined);
    vi.stubEnv('XDG_CACHE_HOME', undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
}
