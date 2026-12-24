const HEADLESS_SHELL = /^chromium_headless_shell-(\d+)$/;

const revision = (folder: string): number => Number(HEADLESS_SHELL.exec(folder)?.[1]);

// Selects from the folder names in the cache of Playwright.
export function newestHeadlessShell(folders: ReadonlyArray<string>): string | undefined {
  return folders
    .filter((folder) => HEADLESS_SHELL.test(folder))
    .toSorted((a, b) => revision(b) - revision(a))
    .at(0);
}
