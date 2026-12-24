// Finds the headless shell of Chromium on this machine and makes a PNG file of an HTML page with it.
// A full Chromium does not work: revision 1246 wrote no file with `--headless --screenshot` and did not end.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { runCommand } from '../run-command.ts';
import type { Page } from './draw-capture.ts';
import { findInPath } from './find-in-path.ts';
import { newestHeadlessShell } from './newest-headless-shell.ts';
import { pngSize } from './png-size.ts';

const TIMEOUT_MS = 60_000;
const SCALE = 2;
const COMMAND = 'chrome-headless-shell';

function playwrightCache(): string {
  const { PLAYWRIGHT_BROWSERS_PATH: path } = process.env;
  if (path !== undefined && path !== '') {
    return path;
  }
  return platform() === 'darwin'
    ? join(homedir(), 'Library/Caches/ms-playwright')
    : join(homedir(), '.cache/ms-playwright');
}

// The name of the inner folder has the platform, for example `chrome-headless-shell-linux64`.
function findPlaywrightShell(): string | undefined {
  const cache = playwrightCache();
  const newest = existsSync(cache) ? newestHeadlessShell(readdirSync(cache)) : undefined;
  if (newest === undefined) {
    return undefined;
  }
  return readdirSync(join(cache, newest))
    .map((folder) => join(cache, newest, folder, COMMAND))
    .find((path) => existsSync(path));
}

export function findHeadlessShell(): string {
  const { CHROMIUM_PATH: selected } = process.env;
  if (selected !== undefined && selected !== '') {
    if (!existsSync(selected)) {
      throw new Error(`CHROMIUM_PATH names ${selected}, but this file does not exist.`);
    }
    return selected;
  }
  const found = findPlaywrightShell() ?? findInPath(COMMAND);
  if (found === undefined) {
    throw new Error(
      'The script found no headless shell of Chromium. Run "npx playwright install chromium-headless-shell", or set CHROMIUM_PATH.',
    );
  }
  return found;
}

// Writes `<name>.png` to the folder and gives its path.
export async function renderPng(
  headlessShell: string,
  { html, width, height }: Page,
  folder: string,
  name: string,
): Promise<string> {
  const page = join(folder, `${name}.html`);
  const png = join(folder, `${name}.png`);
  writeFileSync(page, html);
  await runCommand(
    `The render of ${name}.png failed`,
    [
      headlessShell,
      // Many Linux systems and containers do not permit the sandbox. The page is a file of this script with no JavaScript.
      '--no-sandbox',
      '--hide-scrollbars',
      `--user-data-dir=${join(folder, 'chromium')}`,
      `--force-device-scale-factor=${SCALE}`,
      `--window-size=${width},${height}`,
      `--screenshot=${png}`,
      `file://${page}`,
    ],
    { timeoutMs: TIMEOUT_MS },
  );
  // Chromium can end with exit code 0 and write no file.
  const size = existsSync(png) ? pngSize(readFileSync(png)) : undefined;
  if (size?.width !== width * SCALE || size.height !== height * SCALE) {
    throw new Error(
      `The render of ${name}.png failed: ${headlessShell} wrote no image with ${width * SCALE} x ${height * SCALE} pixels.`,
    );
  }
  return png;
}
