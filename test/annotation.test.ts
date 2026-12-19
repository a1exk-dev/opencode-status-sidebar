import { describe, expect, test } from 'vitest';
import { errorAnnotation } from '../scripts/annotation.ts';

describe('errorAnnotation', () => {
  test('gives a one-line error annotation for a one-line message', () => {
    expect(errorAnnotation('The version pins disagree.')).toBe(
      '::error::The version pins disagree.',
    );
  });

  test('keeps each line of a multi-line message in one annotation', () => {
    expect(errorAnnotation('Fix it:\n1. Run git fetch.')).toBe(
      '::error::Fix it:%0A1. Run git fetch.',
    );
  });

  test('keeps a percent sign in a branch name as text', () => {
    expect(errorAnnotation('It comes from feature/a%0Ab.')).toBe(
      '::error::It comes from feature/a%250Ab.',
    );
  });
});
