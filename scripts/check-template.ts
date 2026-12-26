// Runs the checks of the template repo with the packed tarball of this Plugin. The template repo gets this Plugin from npm, so
// its own CI finds a break of `/sdk` only after a release.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { errorAnnotation } from './annotation.ts';
import { packPlugin } from './pack-plugin.ts';

const PACKAGE = '@a1exk-dev/opencode-status-sidebar';
const TEMPLATE = 'https://github.com/a1exk-dev/opencode-status-sidebar-plugin-template.git';

const root = fileURLToPath(new URL('../', import.meta.url));

// Throws when the command fails.
const run = (cwd: string, command: string, ...args: ReadonlyArray<string>): void => {
  process.stdout.write(`\n> ${command} ${args.join(' ')}\n`);
  execFileSync(command, args, { cwd, stdio: 'inherit' });
};

// `bun add` cannot do this, because it also looks for the old version on npm.
function pointToTarball(project: string, tarball: string): void {
  const path = join(project, 'package.json');
  const text = readFileSync(path, 'utf8');
  const entry = new RegExp(`("${PACKAGE}": )"[^"]*"`);
  if (!entry.test(text)) {
    throw new Error(`package.json of the template repo does not have ${PACKAGE}.`);
  }
  writeFileSync(
    path,
    text.replace(entry, (_, key: string) => `${key}${JSON.stringify(`file:${tarball}`)}`),
  );
}

const template = process.argv[2] ?? TEMPLATE;
const temp = mkdtempSync(join(tmpdir(), 'check-template-'));
try {
  process.stdout.write('Building and packing this Plugin.\n');
  const tarball = await packPlugin(temp);
  const project = join(temp, 'template');
  run(root, 'git', 'clone', '--quiet', template, project);
  pointToTarball(project, tarball);
  // The cache of bun can hold an older tarball with the same version.
  run(project, 'bun', 'install', '--no-cache');
  run(project, 'bun', 'run', 'check');
  process.stdout.write('\nThe template repo passes its checks with this Plugin.\n');
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stdout.write(
    `\n${errorAnnotation(`The check of the template repo failed. ${reason}`)}\n`,
  );
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
