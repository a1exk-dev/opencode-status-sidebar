import { beforeEach } from 'vitest';
import { clearRegistry } from './registry-entries.ts';

// `globalThis` stays between the tests of a file.
beforeEach(clearRegistry);
