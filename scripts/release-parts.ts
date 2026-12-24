import { tagOf } from './version.ts';

export interface ReleaseState {
  mergeCommitTags: ReadonlyArray<string>;
  // The tag of each GitHub Release that is not a draft.
  releaseTags: ReadonlyArray<string>;
}

export interface AbsentParts {
  tag: boolean;
  release: boolean;
}

// A second run of the job `release` makes only the parts that the first run did not make.
export function findAbsentParts(
  version: string,
  { mergeCommitTags, releaseTags }: ReleaseState,
): AbsentParts {
  const tag = tagOf(version);
  return { tag: !mergeCommitTags.includes(tag), release: !releaseTags.includes(tag) };
}
