import { readFileSync } from 'node:fs';
import { findPinMismatches } from './version-pins.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const mismatches = findPinMismatches({
  dockerfile: read('Dockerfile'),
  nodeVersion: read('.node-version'),
  packageJson: read('package.json'),
});

for (const { arg, dockerfile, expected, source } of mismatches) {
  process.stderr.write(
    `Dockerfile ARG ${arg} is ${dockerfile ?? 'missing'}, but ${source} gives ${expected ?? 'no version'}.\n`,
  );
}

if (mismatches.length > 0) {
  process.exitCode = 1;
} else {
  process.stdout.write('The version pins agree.\n');
}
