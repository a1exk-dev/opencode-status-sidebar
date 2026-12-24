// Makes the images of the README: plays the sample session in a real opencode and draws the screen as 2 PNG files.
// A person runs this script and commits the images. CI does not run it.
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCapture } from './images/capture.ts';
import { findHeadlessShell, renderPng } from './images/chromium.ts';
import { drawCapture, FONT } from './images/draw-capture.ts';
import { findInPath } from './images/find-in-path.ts';
import { playSession } from './images/play-session.ts';
import type { Captures } from './images/play-session.ts';
import { replaceFiles } from './images/replace-files.ts';
import { startTerminal } from './images/terminal.ts';
import { packPlugin } from './pack-plugin.ts';
import { runCommand, stopCommands } from './run-command.ts';
import { startFakeModel } from './sample-session/fake-model.ts';
import { createSampleHome } from './sample-session/sample-home.ts';
import { passkeySession } from './sample-session/session.ts';
import { startSignInServer } from './sample-session/sign-in-server.ts';

const TOOLS = ['opencode', 'tmux', 'git', 'bun', 'npm', 'ps', 'fc-list'];
// With this size, the Sidebar shows no scrollbar.
const SIZE = { columns: 122, rows: 52 };
const FONT_TIMEOUT_MS = 10_000;

const images = fileURLToPath(new URL('../docs/images/', import.meta.url));

const log = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

async function checkTools(): Promise<{ opencode: string; headlessShell: string }> {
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
  return { opencode, headlessShell: findHeadlessShell() };
}

// The last function that a step adds runs first.
const cleanups: Array<() => void> = [];

function cleanUp(): void {
  // After a signal, a command can still run and write in the temporary folder.
  stopCommands();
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
  const { headlessShell, opencode } = await checkTools();
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'images-')));
  cleanups.push(() => {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
  log('Building and packing this Plugin.');
  const captures = await playInOpencode(opencode, folder);
  log('Drawing the images.');
  const render = (name: keyof Captures) =>
    renderPng(headlessShell, drawCapture(parseCapture(captures[name]), SIZE), folder, name);
  const sidebar = await render('sidebar');
  const settings = await render('settings');
  // The 2 images show the same session, so the script writes both or none.
  mkdirSync(images, { recursive: true });
  replaceFiles([
    { from: sidebar, to: join(images, 'sidebar.png') },
    { from: settings, to: join(images, 'settings.png') },
  ]);
}

// tmux, opencode, and a command that runs do not end with this process, so a signal must also clean up.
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
