import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCommand } from './run-command.ts';

const BUILD_TIMEOUT_MS = 120_000;
const PACK_TIMEOUT_MS = 60_000;

const root = fileURLToPath(new URL('../', import.meta.url));

// Builds this Plugin and packs it into the folder. Gives the path of the tarball.
export async function packPlugin(folder: string): Promise<string> {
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
