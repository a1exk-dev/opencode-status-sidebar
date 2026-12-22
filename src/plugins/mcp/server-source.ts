import type { OpencodeFolders } from '../../opencode-folders.ts';
import { namesBelow, namesOf } from '../folder-names.ts';

// Where the config of a server comes from. `config` is a file in a different folder.
export type ServerSource = 'user' | 'project' | 'config';

// The folders that tell the source. `session` is the session folder. It is undefined when opencode does not have the session.
type SourceFolders = Pick<OpencodeFolders, 'config'> & { readonly session: string | undefined };

// Tells if the file is in the session folder or in a parent folder, or in `.opencode` of one of them.
function isProjectFile(path: string, session: string): boolean {
  const names = namesOf(path).slice(0, -1);
  const folder = names.at(-1) === '.opencode' ? names.slice(0, -1) : names;
  return namesBelow(session, folder.join('/')) !== undefined;
}

// The source of a server, from the path of its config document. With no path, the source is not known. The user rule is first,
// because the config folder can also be a parent of the session folder.
export function serverSource(
  path: string | undefined,
  { config, session }: SourceFolders,
): ServerSource | undefined {
  if (path === undefined) {
    return undefined;
  }
  if (namesBelow(path, config) !== undefined) {
    return 'user';
  }
  return session !== undefined && isProjectFile(path, session) ? 'project' : 'config';
}
