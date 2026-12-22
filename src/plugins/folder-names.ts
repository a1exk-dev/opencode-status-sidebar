// The folder names of a path. The separators of Windows also count.
export const namesOf = (path: string): ReadonlyArray<string> =>
  path.split(/[/\\]/).filter((name) => name !== '');

// The names of `path` after `folder`, or undefined when `path` is not in `folder`. It compares full names, so `/a/bc` is not
// in `/a/b`.
export function namesBelow(path: string, folder: string): ReadonlyArray<string> | undefined {
  const names = namesOf(path);
  const parents = namesOf(folder);
  return parents.every((name, index) => names[index] === name)
    ? names.slice(parents.length)
    : undefined;
}
