import { join } from 'node:path';

// The folders in which opencode finds its config, its cache, and the skills of the user. This file must not import OpenTUI,
// Solid, or a module of the Sidebar, so that the 2 parts of the Plugin can use the same rules.
export type OpencodeFolders = {
  readonly home: string;
  readonly config: string;
  readonly cache: string;
};

type Environment = Readonly<Record<string, string | undefined>>;

// The folders of an opencode process, by the rules of opencode. `home` is the home folder of the user. Like opencode, an empty
// XDG variable counts as not set.
export function opencodeFolders(env: Environment, home: string): OpencodeFolders {
  const below = (xdgFolder: string | undefined, fallback: string): string =>
    join(xdgFolder || join(home, fallback), 'opencode');
  return {
    home,
    config: env['OPENCODE_CONFIG_DIR'] || below(env['XDG_CONFIG_HOME'], '.config'),
    cache: below(env['XDG_CACHE_HOME'], '.cache'),
  };
}
