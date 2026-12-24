import { expect, test } from 'vitest';
import { planPublish } from '../scripts/publish-plan.ts';

test('publishes a version that npm does not have', () => {
  expect(planPublish('@a1exk-dev/a', 'version-absent')).toBe('publish');
});

test('publishes nothing when npm already has the version', () => {
  expect(planPublish('@a1exk-dev/a', 'version-found')).toBe('skip');
});

test('tells that the first publish is manual when the package is not on npm', () => {
  expect(() => planPublish('@a1exk-dev/a', 'package-absent')).toThrow(
    'The package @a1exk-dev/a is not on npm. The first publish is manual',
  );
});
