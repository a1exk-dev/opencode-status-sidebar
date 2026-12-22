import type { OpencodeFolders } from '../../opencode-folders.ts';

// Where a skill comes from. `configured` is a path in the `skills` setting of opencode, or a different folder.
export type SourceKind = 'user' | 'project' | 'built-in' | 'mcp' | 'configured' | 'url';

// The source of a skill. `text` is the text that the user sees.
export type Source = { readonly kind: SourceKind; readonly text: string };

// The folders that tell the source of a path. `session` is the session folder. It is undefined when opencode does not have the
// session.
export type SourceFolders = OpencodeFolders & { readonly session: string | undefined };

const URI = 'skill://';
const SKILL_FOLDERS: ReadonlySet<string | undefined> = new Set(['skill', 'skills']);
// The folders for the skills of other agents.
const AGENT_FOLDERS: ReadonlySet<string | undefined> = new Set(['.claude', '.agents']);

// The ID in an address `skill://<id>` or `skill://<id>/<file>`. It is undefined for a path on the disk.
export const idOfAddress = (path: string): string | undefined =>
  path.startsWith(URI) ? path.slice(URI.length).split('/')[0] : undefined;

// The folder names of a path. The separators of Windows also count.
const namesOf = (path: string): ReadonlyArray<string> =>
  path.split(/[/\\]/).filter((name) => name !== '');

// The names of `path` after `folder`, or undefined when `path` is not in `folder`. It compares full names, so `/a/bc` is not
// in `/a/b`.
function namesBelow(path: string, folder: string): ReadonlyArray<string> | undefined {
  const names = namesOf(path);
  const parents = namesOf(folder);
  return parents.every((name, index) => names[index] === name)
    ? names.slice(parents.length)
    : undefined;
}

// opencode writes the separators in a server name in their URL form, because an ID cannot have a separator. Other `%` signs
// are a part of the name.
const serverName = (label: string): string => label.replaceAll(/%2f|%5c/gi, decodeURIComponent);

const isAgentFolder = ([folder, skills]: ReadonlyArray<string>): boolean =>
  AGENT_FOLDERS.has(folder) && skills === 'skills';

function isUserSkill(path: string, { home, config }: SourceFolders): boolean {
  const inConfig = namesBelow(path, config) ?? [];
  // A config folder can also have the config of 1 project, in `project/<id>`.
  const root = inConfig[0] === 'project' ? inConfig[2] : inConfig[0];
  return SKILL_FOLDERS.has(root) || isAgentFolder(namesBelow(path, home) ?? []);
}

// Tells if the path is in a skill folder of the session folder or of one of its parent folders.
function isProjectSkill(path: string, { session }: SourceFolders): boolean {
  if (session === undefined) {
    return false;
  }
  const names = namesOf(session);
  const parents = Array.from({ length: names.length + 1 }, (_, depth) => names.slice(0, depth));
  return parents.some((parent) => {
    const below = namesBelow(path, parent.join('/')) ?? [];
    return below[0] === '.opencode' ? SKILL_FOLDERS.has(below[1]) : isAgentFolder(below);
  });
}

// The source of a skill, from the path of its file or of its folder. The first rule that applies gives the source. The user
// rules are before the project rule, because the home folder is often a parent of the session folder.
export function skillSource(path: string, folders: SourceFolders): Source {
  const id = idOfAddress(path);
  if (id !== undefined) {
    const end = id.indexOf(':');
    return end === -1
      ? { kind: 'built-in', text: 'built-in' }
      : { kind: 'mcp', text: serverName(id.slice(0, end)) };
  }
  if (namesBelow(path, folders.cache)?.[0] === 'skills') {
    return { kind: 'url', text: 'url' };
  }
  if (isUserSkill(path, folders)) {
    return { kind: 'user', text: 'user' };
  }
  return isProjectSkill(path, folders)
    ? { kind: 'project', text: 'project' }
    : { kind: 'configured', text: 'config' };
}
