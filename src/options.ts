export type Options = {
  readonly sidebar: boolean;
  readonly statusLine: boolean;
  readonly warnings: ReadonlyArray<string>;
};

type Name = 'sidebar' | 'statusLine';

// Each option is a boolean with the default true. An incorrect value gives a warning, and the default applies.
// The values come from the config entry of the user, so they can have any type.
export type RawOptions = {
  readonly sidebar?: unknown;
  readonly statusLine?: unknown;
};

export function parseOptions(raw: RawOptions): Options {
  const warnings: Array<string> = [];
  const read = (name: Name): boolean => {
    const value = raw[name];
    if (value === undefined) {
      return true;
    }
    if (typeof value !== 'boolean') {
      warnings.push(`"${name}" must be true or false. The Plugin uses true.`);
      return true;
    }
    return value;
  };
  const sidebar = read('sidebar');
  const statusLine = read('statusLine');
  return { sidebar, statusLine, warnings };
}
