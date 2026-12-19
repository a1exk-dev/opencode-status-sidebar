import { describe, expect, test } from 'vitest';
import { findPinMismatches } from '../scripts/version-pins.ts';

const dockerfile = (node: string, bun: string) =>
  `ARG NODE_VERSION=${node}\nARG BUN_VERSION=${bun}\nFROM oven/bun:\${BUN_VERSION}-slim AS bun\nFROM node:\${NODE_VERSION}-slim\n`;

const packageJson = (bun: string) =>
  JSON.stringify({ name: 'x', packageManager: `bun@${bun}` }, null, 2);

describe('findPinMismatches', () => {
  test('returns no mismatch when the pins agree', () => {
    expect(
      findPinMismatches({
        dockerfile: dockerfile('26', '1.4.4'),
        nodeVersion: '26\n',
        packageJson: packageJson('1.4.4'),
      }),
    ).toEqual([]);
  });

  test('returns one mismatch with both values when NODE_VERSION disagrees with .node-version', () => {
    expect(
      findPinMismatches({
        dockerfile: dockerfile('24', '1.4.4'),
        nodeVersion: '26\n',
        packageJson: packageJson('1.4.4'),
      }),
    ).toEqual([{ arg: 'NODE_VERSION', dockerfile: '24', source: '.node-version', expected: '26' }]);
  });

  test('returns one mismatch with both values when BUN_VERSION disagrees with packageManager', () => {
    expect(
      findPinMismatches({
        dockerfile: dockerfile('26', '1.3.0'),
        nodeVersion: '26\n',
        packageJson: packageJson('1.4.4'),
      }),
    ).toEqual([
      { arg: 'BUN_VERSION', dockerfile: '1.3.0', source: 'packageManager', expected: '1.4.4' },
    ]);
  });

  test('returns 2 mismatches when both pins disagree', () => {
    expect(
      findPinMismatches({
        dockerfile: dockerfile('24', '1.3.0'),
        nodeVersion: '26\n',
        packageJson: packageJson('1.4.4'),
      }),
    ).toEqual([
      { arg: 'NODE_VERSION', dockerfile: '24', source: '.node-version', expected: '26' },
      { arg: 'BUN_VERSION', dockerfile: '1.3.0', source: 'packageManager', expected: '1.4.4' },
    ]);
  });

  test('returns a mismatch when the Dockerfile has no ARG for a pin', () => {
    expect(
      findPinMismatches({
        dockerfile: 'ARG BUN_VERSION=1.4.4\nFROM node:26-slim\n',
        nodeVersion: '26\n',
        packageJson: packageJson('1.4.4'),
      }),
    ).toEqual([
      { arg: 'NODE_VERSION', dockerfile: undefined, source: '.node-version', expected: '26' },
    ]);
  });
});
