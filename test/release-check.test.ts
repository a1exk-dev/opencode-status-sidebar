import { describe, expect, test } from 'vitest';
import { checkRelease } from '../scripts/release-check.ts';

const changelog = (version: string) =>
  `# Changelog\n\n## [${version}] - 2026-12-22\n\n### Fixed\n\n- Correct the crash\n`;

// A pull request whose package.json and changelog both have `version`.
const release = (headRef: string, version: string, tags: Array<string>) => ({
  headRef,
  packageVersion: version,
  changelog: changelog(version),
  tags,
  mergeCommitTags: [],
});

const text = '### Fixed\n\n- Correct the crash';

describe('checkRelease', () => {
  test.each([
    ['a release above the last tag', 'release/1.3.0', '1.3.0', ['v1.2.0', 'v1.2.1']],
    ['a release with no tag', 'release/1.0.0', '1.0.0', []],
    ['release/0.10.0 after v0.9.0', 'release/0.10.0', '0.10.0', ['v0.9.0']],
  ])('passes %s', (_, headRef, version, tags) => {
    expect(checkRelease(release(headRef, version, tags))).toEqual({ version, text });
  });

  test.each([
    ['a hotfix after the last tag', 'hotfix/crash', '1.2.2', ['v1.2.1', 'v1.2.0']],
    ['a hotfix after v0.10.0 and v0.9.0', 'hotfix/crash', '0.10.1', ['v0.10.0', 'v0.9.0']],
    [
      'a hotfix with tags of a different form',
      'hotfix/crash',
      '1.2.2',
      ['v1.2.1', 'v9.9.9-rc.1', 'v2.0', 'v3', '4.0.0', 'v01.9.0', 'version-1'],
    ],
  ])('passes %s', (_, headRef, version, tags) => {
    expect(checkRelease(release(headRef, version, tags))).toEqual({ version, text });
  });

  test.each([
    ['equal to', 'release/1.2.0', '1.2.0'],
    ['lower than', 'release/1.1.9', '1.1.9'],
  ])('fails a release %s the last tag and names the 2 versions', (_, headRef, version) => {
    expect(checkRelease(release(headRef, version, ['v1.2.0', 'v1.0.0']))).toEqual({
      errors: [
        `The version of ${headRef} must be higher than the last tag v1.2.0, but it is ${version}.`,
      ],
    });
  });

  test('fails a hotfix with no version tag', () => {
    expect(checkRelease(release('hotfix/crash', '0.0.1', ['version-1']))).toEqual({
      errors: [
        'A hotfix needs a last tag vX.Y.Z, but the repo has no such tag. Release a version from release/X.Y.Z first.',
      ],
    });
  });

  test('fails a branch that gives no version', () => {
    expect(checkRelease(release('develop', '1.3.0', ['v1.2.0']))).toEqual({
      errors: ['The branch must be release/X.Y.Z or hotfix/<name>, but it is develop.'],
    });
  });

  test('fails a different version in package.json and in the changelog with 1 error for each', () => {
    expect(
      checkRelease({
        ...release('hotfix/crash', '1.2.2', ['v1.2.1']),
        packageVersion: '1.2.1',
        changelog: changelog('1.3.0'),
      }),
    ).toEqual({
      errors: [
        'The version in package.json must be 1.2.2, but it is 1.2.1.',
        'The top entry of CHANGELOG.md must have the heading "## [1.2.2] - YYYY-MM-DD", but the heading is "## [1.3.0] - 2026-12-22".',
      ],
    });
  });

  describe('when the merge commit already has a tag', () => {
    test.each([
      ['release', 'release/1.3.0', '1.3.0'],
      ['hotfix', 'hotfix/crash', '1.2.1'],
    ])('passes the second run of a %s', (_, headRef, version) => {
      expect(
        checkRelease({
          ...release(headRef, version, ['v1.2.0', `v${version}`]),
          mergeCommitTags: [`v${version}`],
        }),
      ).toEqual({ version, text });
    });

    test('fails when the tag is not the tag of this release', () => {
      expect(
        checkRelease({
          ...release('release/1.3.0', '1.3.0', ['v1.2.0', 'v2.0.0']),
          mergeCommitTags: ['v2.0.0'],
        }),
      ).toEqual({ errors: [expect.stringContaining('last tag v2.0.0')] });
    });
  });
});
