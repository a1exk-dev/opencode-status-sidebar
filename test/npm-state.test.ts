import { expect, test } from 'vitest';
import { readNpmState } from '../scripts/npm-state.ts';

// The registry gave each of these forms on 2026-12-24.
const packageBody = (...versions: ReadonlyArray<string>) =>
  JSON.stringify({
    name: '@a1exk-dev/a',
    'dist-tags': { latest: versions.at(-1) },
    versions: Object.fromEntries(versions.map((version) => [version, { version }])),
  });

test.each([
  ['a version that npm has', 200, packageBody('1.0.0', '1.1.0'), 'version-found'],
  ['a package without the version', 200, packageBody('0.9.0', '1.0.0'), 'version-absent'],
  ['a package that is not on npm', 404, '{"error":"Not found"}', 'package-absent'],
  ['a package with only the npm placeholder', 200, packageBody('0.0.0-stage'), 'package-absent'],
])('finds %s', (_, status, body, state) => {
  expect(readNpmState({ status, body }, '1.1.0')).toBe(state);
});

test.each([
  ['a rate limit', 429, '{"error":"Too many requests"}'],
  ['a server error', 503, '<html>Service Unavailable</html>'],
  ['a page that is not JSON', 200, '<html>Sign in to the network</html>'],
  ['JSON without the versions', 200, '{"error":"Not found"}'],
])('throws for %s and shows the response', (_, status, body) => {
  expect(() => readNpmState({ status, body }, '1.1.0')).toThrow(
    `npm gave an unexpected response with the status ${status}: ${body}`,
  );
});
