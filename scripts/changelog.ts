export type TopEntry = { text: string } | { error: string };

const LINK_DEFINITION = /^\[[^\]]+\]: /;

// Gives the text of the top entry, which must be the entry of `version`.
// The top entry is the first `## ` section, so an `Unreleased` section at the top is an error.
export function readTopEntry(changelog: string, version: string): TopEntry {
  const [heading = '', ...lines] = (changelog.split(/^(?=## )/m)[1] ?? '').split('\n');
  if (/^## \[(.+)\] - \d{4}-\d{2}-\d{2}$/.exec(heading)?.[1] !== version) {
    const actual = heading === '' ? 'the file has no entry' : `the heading is "${heading}"`;
    return {
      error: `The top entry of CHANGELOG.md must have the heading "## [${version}] - YYYY-MM-DD", but ${actual}.`,
    };
  }
  return {
    text: lines
      .filter((line) => !LINK_DEFINITION.test(line))
      .join('\n')
      .trim(),
  };
}
