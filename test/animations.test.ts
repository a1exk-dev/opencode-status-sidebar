import { describe, expect, test } from 'vitest';
import { animationsOn } from '../src/animations.ts';

const other = { id: 'app.exit', title: 'Enable animations' };

describe('animationsOn', () => {
  test.each([
    ['Enable animations', false],
    ['Disable animations', true],
    ['Toggle animations', true],
  ])('reads the title %o of the opencode command', (title, expected) => {
    expect(animationsOn([other, { id: 'app.toggle.animations', title }])).toBe(expected);
  });

  test('gives on when opencode does not have the command', () => {
    expect(animationsOn([other])).toBe(true);
  });
});
