// "replace" hides the opencode sidebar Sections and the directory row. "append" keeps them.
export type SidebarMode = 'replace' | 'append';

export type Options = {
  readonly sidebar: boolean;
  readonly sidebarMode: SidebarMode;
  readonly statusLine: boolean;
  readonly warnings: ReadonlyArray<string>;
};

type Name = 'sidebar' | 'statusLine';

const isSidebarMode = (value: unknown): value is SidebarMode =>
  value === 'replace' || value === 'append';

// An incorrect value gives a warning, and the default applies.
// The values come from the config entry of the user, so they can have any type.
export type RawOptions = {
  readonly sidebar?: unknown;
  readonly sidebarMode?: unknown;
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
  const sidebarMode = readSidebarMode(raw.sidebarMode, sidebar, warnings);
  const statusLine = read('statusLine');
  return { sidebar, sidebarMode, statusLine, warnings };
}

// With sidebar: false, the Plugin claims no sidebar slot, so it does not examine the value of sidebarMode.
function readSidebarMode(value: unknown, sidebar: boolean, warnings: Array<string>): SidebarMode {
  if (value === undefined) {
    return 'replace';
  }
  if (!sidebar) {
    warnings.push('"sidebar" is false, so the Plugin ignores "sidebarMode".');
    return 'replace';
  }
  if (!isSidebarMode(value)) {
    warnings.push('"sidebarMode" must be "replace" or "append". The Plugin uses "replace".');
    return 'replace';
  }
  return value;
}
