import { readTopEntry } from './changelog.ts';

export interface ReleaseFiles {
  // The head branch of the pull request into main.
  headRef: string;
  packageVersion: string;
  changelog: string;
  // All tags of the repo. The check ignores a tag that does not have the form vX.Y.Z.
  tags: ReadonlyArray<string>;
  // The tags on the merge commit. Before the merge, there are none.
  mergeCommitTags: ReadonlyArray<string>;
}

// `text` is the changelog entry without its heading and without the link definitions.
export type ReleaseCheck = { version: string; text: string } | { errors: Array<string> };

type Version = readonly [major: number, minor: number, patch: number];

function parseVersion(text: string, prefix: string): Version | undefined {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(text.slice(prefix.length));
  return text.startsWith(prefix) && match !== null
    ? [Number(match[1]), Number(match[2]), Number(match[3])]
    : undefined;
}

const compare = (a: Version, b: Version) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function findLastVersion(tags: ReadonlyArray<string>): Version | undefined {
  return tags
    .flatMap((tag) => {
      const version = parseVersion(tag, 'v');
      return version === undefined ? [] : [version];
    })
    .toSorted(compare)
    .at(-1);
}

function findCorrectVersion(
  headRef: string,
  last: Version | undefined,
): { version: string } | { error: string } {
  if (headRef.startsWith('hotfix/')) {
    return last === undefined
      ? {
          error:
            'A hotfix needs a last tag vX.Y.Z, but the repo has no such tag. Release a version from release/X.Y.Z first.',
        }
      : { version: `${last[0]}.${last[1]}.${last[2] + 1}` };
  }
  const release = parseVersion(headRef, 'release/');
  if (release === undefined) {
    return { error: `The branch must be release/X.Y.Z or hotfix/<name>, but it is ${headRef}.` };
  }
  const version = release.join('.');
  if (last !== undefined && compare(release, last) <= 0) {
    return {
      error: `The version of ${headRef} must be higher than the last tag v${last.join('.')}, but it is ${version}.`,
    };
  }
  return { version };
}

// Gives the version and the text of a release, or each error that stops it.
export function checkRelease({
  headRef,
  packageVersion,
  changelog,
  tags,
  mergeCommitTags,
}: ReleaseFiles): ReleaseCheck {
  // In a second run of the release, the tag of this release is not the last tag before it.
  const ownTag = `v${packageVersion}`;
  const earlierTags = mergeCommitTags.includes(ownTag)
    ? tags.filter((tag) => tag !== ownTag)
    : tags;

  const correct = findCorrectVersion(headRef, findLastVersion(earlierTags));
  if ('error' in correct) {
    return { errors: [correct.error] };
  }
  const { version } = correct;
  const errors: Array<string> = [];
  if (packageVersion !== version) {
    errors.push(`The version in package.json must be ${version}, but it is ${packageVersion}.`);
  }
  const entry = readTopEntry(changelog, version);
  if ('error' in entry) {
    return { errors: [...errors, entry.error] };
  }
  return errors.length > 0 ? { errors } : { version, text: entry.text };
}
