import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { errorAnnotation } from './annotation.ts';
import { rewriteImports } from './rewrite-imports.ts';

type TransformSolidSource = (code: string, options: { filename: string }) => Promise<string>;

function isTransform(value: unknown): value is TransformSolidSource {
  return typeof value === 'function';
}

const root = new URL('../', import.meta.url);
const srcDir = new URL('src/', root);
const distDir = new URL('dist/', root);

// The package does not export solid-transform.js, so the build finds the file next to the package entry.
async function loadTransform(): Promise<TransformSolidSource> {
  const entry = createRequire(import.meta.url).resolve('@opentui/solid');
  const url = pathToFileURL(join(dirname(entry), 'scripts', 'solid-transform.js'));
  const module: unknown = await import(url.href);
  if (typeof module !== 'object' || module === null || !('transformSolidSource' in module)) {
    throw new Error(`${url.pathname} does not export transformSolidSource.`);
  }
  const { transformSolidSource } = module;
  if (!isTransform(transformSolidSource)) {
    throw new Error(`${url.pathname} does not export transformSolidSource as a function.`);
  }
  return transformSolidSource;
}

async function listSources(dir: URL): Promise<Array<string>> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter(
      (entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts'),
    )
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();
}

if (!existsSync(new URL('tui.tsx', srcDir))) {
  process.stdout.write(
    `${errorAnnotation('The build needs src/tui.tsx, and the file is not there.')}\n`,
  );
  process.exitCode = 1;
} else {
  const transformSolidSource = await loadTransform();
  const srcRoot = srcDir.pathname;
  await rm(distDir, { recursive: true, force: true });
  for (const file of await listSources(srcDir)) {
    const transformed = await transformSolidSource(await readFile(file, 'utf8'), {
      filename: file,
    });
    const target = new URL(file.slice(srcRoot.length).replace(/\.tsx?$/, '.js'), distDir);
    await mkdir(new URL('./', target), { recursive: true });
    await writeFile(target, rewriteImports(transformed));
    process.stdout.write(`Built ${target.pathname.slice(distDir.pathname.length)}\n`);
  }
}
