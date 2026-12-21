// "replace" hides the opencode sidebar items and the directory row. "append" keeps them.
export type SidebarMode = 'replace' | 'append';

export type Options = {
  readonly sidebar: boolean;
  readonly sidebarMode: SidebarMode;
  readonly warnings: ReadonlyArray<string>;
};

const isSidebarMode = (value: unknown): value is SidebarMode =>
  value === 'replace' || value === 'append';

// An incorrect value gives a warning, and the default applies.
// The values come from the config entry of the user, so they can have any type.
export type RawOptions = {
  readonly sidebar?: unknown;
  readonly sidebarMode?: unknown;
};

export function parseOptions(raw: RawOptions): Options {
  const warnings: Array<string> = [];
  const sidebar = readSidebar(raw.sidebar, warnings);
  const sidebarMode = readSidebarMode(raw.sidebarMode, sidebar, warnings);
  return { sidebar, sidebarMode, warnings };
}

function readSidebar(value: unknown, warnings: Array<string>): boolean {
  if (value === undefined) {
    return true;
  }
  if (typeof value !== 'boolean') {
    warnings.push('"sidebar" must be true or false. The Plugin uses true.');
    return true;
  }
  return value;
}

const DEFAULT_SIDEBAR_MODE: SidebarMode = 'replace';

// With sidebar: false, the Plugin claims no sidebar slot. Then any sidebarMode value gives a warning, and the
// Plugin does not examine the value.
function readSidebarMode(value: unknown, sidebar: boolean, warnings: Array<string>): SidebarMode {
  if (value === undefined) {
    return DEFAULT_SIDEBAR_MODE;
  }
  if (!sidebar) {
    warnings.push('"sidebar" is false, so the Plugin ignores "sidebarMode".');
    return DEFAULT_SIDEBAR_MODE;
  }
  if (!isSidebarMode(value)) {
    warnings.push(
      `"sidebarMode" must be "replace" or "append". The Plugin uses "${DEFAULT_SIDEBAR_MODE}".`,
    );
    return DEFAULT_SIDEBAR_MODE;
  }
  return value;
}
