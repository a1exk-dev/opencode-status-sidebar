import { expect, test } from 'vitest';
import { findAbsentParts } from '../scripts/release-parts.ts';

test.each([
  ['the 2 parts in a first run', [], ['v1.2.0'], { tag: true, release: true }],
  ['only the GitHub Release after the tag', ['v1.3.0'], ['v1.2.0'], { tag: false, release: true }],
  [
    'no part when the 2 parts exist',
    ['v1.3.0'],
    ['v1.3.0', 'v1.2.0'],
    { tag: false, release: false },
  ],
])('makes %s', (_, mergeCommitTags, releaseTags, parts) => {
  expect(findAbsentParts('1.3.0', { mergeCommitTags, releaseTags })).toEqual(parts);
});
