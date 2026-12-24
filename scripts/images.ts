// Makes the images of the README: plays the sample session in a real opencode and draws the screen as 2 PNG files.
// A person runs this script and commits the images. CI does not run it.
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCapture } from './images/capture.ts';
import { findChromium, renderPng } from './images/chromium.ts';
import { drawCapture, FONT } from './images/draw-capture.ts';
import { findInPath } from './images/find-in-path.ts';
import { playSession } from './images/play-session.ts';
import type { Captures } from './images/play-session.ts';
import { startTerminal } from './images/terminal.ts';
import { runCommand } from './run-command.ts';
import { startFakeModel } from './sample-session/fake-model.ts';
import { createSampleHome } from './sample-session/sample-home.ts';
import { passkeySession } from './sample-session/session.ts';
import { startSignInServer } from './sample-session/sign-in-server.ts';

const TOOLS = ['opencode', 'tmux', 'git', 'bun', 'npm', 'ps', 'fc-list'];
// With this size, the Sidebar shows no scrollbar.
const SIZE = { columns: 122, rows: 52 };
const FONT_TIMEOUT_MS = 10_000;
const BUILD_TIMEOUT_MS = 120_000;
const PACK_TIMEOUT_MS = 60_000;

const root = fileURLToPath(new URL('../', import.meta.url));
const images = join(root, 'docs/images');

const log = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

async function checkTools(): Promise<{ opencode: string; chromium: string }> {
  const absent = TOOLS.filter((tool) => findInPath(tool) === undefined);
  const opencode = findInPath('opencode');
  if (absent.length > 0 || opencode === undefined) {
    throw new Error(`The PATH does not have these tools: ${absent.join(', ')}.`);
  }
  const fonts = await runCommand('The check of the font failed', ['fc-list', FONT, 'family'], {
    timeoutMs: FONT_TIMEOUT_MS,
  });
  if (fonts.trim() === '') {
    throw new Error(`The font ${FONT} is not on this machine.`);
  }
  return { opencode, chromium: findChromium() };
}

async function packPlugin(folder: string): Promise<string> {
  await runCommand('The build failed', ['bun', 'run', 'build'], {
    cwd: root,
    timeoutMs: BUILD_TIMEOUT_MS,
  });
  await runCommand('npm pack failed', ['npm', 'pack', '--pack-destination', folder], {
    cwd: root,
    timeoutMs: PACK_TIMEOUT_MS,
  });
  const tarball = readdirSync(folder).find((name) => name.endsWith('.tgz'));
  if (tarball === undefined) {
    throw new Error('npm pack wrote no .tgz file.');
  }
  return join(folder, tarball);
}

// The last function that a step adds runs first.
const cleanups: Array<() => void> = [];

function cleanUp(): void {
  for (let step = cleanups.pop(); step !== undefined; step = cleanups.pop()) {
    try {
      step();
    } catch (error) {
      log(`A cleanup step failed: ${String(error)}`);
    }
  }
}

async function playInOpencode(opencode: string, folder: string): Promise<Captures> {
  const tarball = await packPlugin(folder);
  const model = await startFakeModel(passkeySession);
  const signIn = await startSignInServer();
  try {
    const { env, project } = await createSampleHome({
      folder: join(folder, 'sample'),
      plugins: [`file:${tarball}`],
      modelUrl: model.url,
      signInUrl: signIn.url,
    });
    log('Playing the sample session in opencode.');
    const terminal = startTerminal({
      folder,
      size: SIZE,
      cwd: project,
      env,
      command: [opencode, '--standalone'],
    });
    cleanups.push(terminal.stop);
    return await playSession(terminal, model, passkeySession);
  } finally {
    await Promise.all([model.stop(), signIn.stop()]);
  }
}

async function makeImages(): Promise<void> {
  const { chromium, opencode } = await checkTools();
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'images-')));
  cleanups.push(() => {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
  log('Building and packing this Plugin.');
  const captures = await playInOpencode(opencode, folder);
  log('Drawing the images.');
  const render = (name: keyof Captures) =>
    renderPng(chromium, drawCapture(parseCapture(captures[name]), SIZE), folder, name);
  const sidebar = await render('sidebar');
  const settings = await render('settings');
  // The 2 images show the same session, so the script writes both or none.
  mkdirSync(images, { recursive: true });
  copyFileSync(sidebar, join(images, 'sidebar.png'));
  copyFileSync(settings, join(images, 'settings.png'));
}

// tmux and opencode do not end with this process, so Ctrl+C must also clean up.
for (const [signal, code] of [
  ['SIGHUP', 129],
  ['SIGINT', 130],
  ['SIGTERM', 143],
] as const) {
  process.once(signal, () => {
    cleanUp();
    process.exit(code);
  });
}

try {
  await makeImages();
  log('Wrote docs/images/sidebar.png and docs/images/settings.png.');
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`The script changed no image. ${reason}\n`);
  process.exitCode = 1;
} finally {
  cleanUp();
}
