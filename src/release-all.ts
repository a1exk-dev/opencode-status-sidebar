// Gives one function that calls each of the release functions, for example the functions that stop event handlers.
export function releaseAll(releases: ReadonlyArray<() => void>): () => void {
  return () => {
    for (const release of releases) {
      release();
    }
  };
}
