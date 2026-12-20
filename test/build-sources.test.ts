import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { distPathOf, listSources, toJsPath } from '../scripts/build-sources.ts';

describe('toJsPath', () => {
  test.each([
    ['./x.ts', './x.js'],
    ['./x.tsx', './x.js'],
    ['sections/git.tsx', 'sections/git.js'],
    ['./a.js', './a.js'],
    ['./b.json', './b.json'],
    ['./c.tsx.map', './c.tsx.map'],
  ])('changes %s to %s', (path, expected) => {
    expect(toJsPath(path)).toBe(expected);
  });
});

describe('distPathOf', () => {
  test('gives the path of the output file, relative to dist', () => {
    expect(distPathOf('/repo/src/sections/git.tsx', '/repo/src')).toBe('sections/git.js');
  });

  test('works for a file in the source root', () => {
    expect(distPathOf('/repo/src/tui.tsx', '/repo/src')).toBe('tui.js');
  });
});

describe('listSources', () => {
  let dir = '';

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'build-sources-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test('lists the .ts and .tsx files, sorted, with nested files', async () => {
    await mkdir(join(dir, 'sections'));
    await writeFile(join(dir, 'tui.tsx'), '');
    await writeFile(join(dir, 'a.ts'), '');
    await writeFile(join(dir, 'sections', 'git.tsx'), '');
    expect(await listSources(dir)).toEqual([
      join(dir, 'a.ts'),
      join(dir, 'sections', 'git.tsx'),
      join(dir, 'tui.tsx'),
    ]);
  });

  test('skips .d.ts files and other file types', async () => {
    await writeFile(join(dir, 'types.d.ts'), '');
    await writeFile(join(dir, 'data.json'), '');
    await writeFile(join(dir, 'x.ts'), '');
    expect(await listSources(dir)).toEqual([join(dir, 'x.ts')]);
  });
});
