// Shows the home folder as `~`. `/home/alex` stays complete when the home folder is `/home/al`.
export function tildify(path: string, home: string): string {
  if (path === home) {
    return '~';
  }
  return path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
}
