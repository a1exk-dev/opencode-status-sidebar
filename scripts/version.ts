export type Version = readonly [major: number, minor: number, patch: number];

export const TAG_PREFIX = 'v';

export const tagOf = (version: string) => `${TAG_PREFIX}${version}`;

// Reads X.Y.Z after the prefix, with no leading zeros and no pre-release part.
export function parseVersion(text: string, prefix: string): Version | undefined {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(text.slice(prefix.length));
  return text.startsWith(prefix) && match !== null
    ? [Number(match[1]), Number(match[2]), Number(match[3])]
    : undefined;
}
