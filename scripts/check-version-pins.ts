import { readFileSync } from 'node:fs';
import { errorAnnotation } from './annotation.ts';
import { findPinMismatches } from './version-pins.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const mismatches = findPinMismatches({
  dockerfile: read('Dockerfile'),
  nodeVersion: read('.node-version'),
  packageJson: read('package.json'),
});

for (const { arg, actual, expected, source } of mismatches) {
  const message = `Dockerfile ARG ${arg} is ${actual ?? 'missing'}, but ${source} gives ${expected ?? 'no version'}.`;
  process.stdout.write(`${errorAnnotation(message)}\n`);
}

if (mismatches.length > 0) {
  process.exitCode = 1;
} else {
  process.stdout.write('The version pins agree.\n');
}
