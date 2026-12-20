import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

const SOURCE_EXTENSION = /\.tsx?$/;

// The build writes each .ts and .tsx file as a .js file, and rewrites relative imports the same way.
export function toJsPath(path: string): string {
  return path.replace(SOURCE_EXTENSION, '.js');
}

// The path of the output file, relative to dist/, for a file in the source directory.
export function distPathOf(file: string, srcDir: string): string {
  return toJsPath(relative(srcDir, file));
}

export async function listSources(dir: string): Promise<Array<string>> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter(
      (entry) =>
        entry.isFile() && SOURCE_EXTENSION.test(entry.name) && !entry.name.endsWith('.d.ts'),
    )
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();
}
