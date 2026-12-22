import type { Host } from '../host.ts';

// Tells if a folder is in a linked worktree. A subfolder of the main checkout is not a worktree, so this function compares
// the root folders of the project.
export async function isWorktree(
  client: Host['client'],
  directory: string,
  signal: AbortSignal,
): Promise<boolean> {
  const { project } = await client.location.get({ location: { directory } }, { signal });
  return project.directory !== project.canonical;
}
