import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { distPathOf, listSources } from './build-sources.ts';
import { inlineJsonImports } from './inline-json.ts';
import { rewriteImports } from './rewrite-imports.ts';

type TransformSolidSource = (code: string, options: { filename: string }) => Promise<string>;

// This check proves only that the value is a function. It cannot check the parameters or the result.
function isTransformSolidSource(value: unknown): value is TransformSolidSource {
  return typeof value === 'function';
}

const root = new URL('../', import.meta.url);
const srcDir = fileURLToPath(new URL('src/', root));
const distDir = fileURLToPath(new URL('dist/', root));

// `@opentui/solid` does not list `./scripts/solid-transform.js` in its `exports`.
// A direct import fails with ERR_PACKAGE_PATH_NOT_EXPORTED (checked with 0.9.19).
// Thus the build finds the file next to the package entry.
async function loadTransform(): Promise<TransformSolidSource> {
  const entry = createRequire(import.meta.url).resolve('@opentui/solid');
  const url = pathToFileURL(join(dirname(entry), 'scripts', 'solid-transform.js'));
  const module: unknown = await import(url.href);
  if (typeof module !== 'object' || module === null || !('transformSolidSource' in module)) {
    throw new Error(`${url.pathname} does not export transformSolidSource.`);
  }
  const { transformSolidSource } = module;
  if (!isTransformSolidSource(transformSolidSource)) {
    throw new Error(`${url.pathname} does not export transformSolidSource as a function.`);
  }
  return transformSolidSource;
}

if (!existsSync(join(srcDir, 'tui.tsx'))) {
  process.stderr.write('The build needs src/tui.tsx, and the file is not there.\n');
  process.exitCode = 1;
} else {
  const transformSolidSource = await loadTransform();
  await rm(distDir, { recursive: true, force: true });
  for (const file of await listSources(srcDir)) {
    const transformed = await transformSolidSource(await readFile(file, 'utf8'), {
      filename: file,
    });
    const distPath = distPathOf(file, srcDir);
    const target = join(distDir, distPath);
    await mkdir(dirname(target), { recursive: true });
    const inlined = inlineJsonImports(transformed, (specifier) =>
      readFileSync(join(dirname(file), specifier), 'utf8'),
    );
    await writeFile(target, rewriteImports(inlined));
    process.stdout.write(`Built ${distPath}\n`);
  }
}
