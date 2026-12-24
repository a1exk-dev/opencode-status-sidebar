import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { replaceFiles } from '../scripts/images/replace-files.ts';

let folder = '';
const path = (name: string): string => join(folder, name);

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'replace-files-'));
  writeFileSync(path('a.new'), 'new a');
  writeFileSync(path('a.png'), 'old a');
  writeFileSync(path('b.png'), 'old b');
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

const replaceBoth = (): void => {
  replaceFiles([
    { from: path('a.new'), to: path('a.png') },
    { from: path('b.new'), to: path('b.png') },
  ]);
};

test('replaces each file', () => {
  writeFileSync(path('b.new'), 'new b');
  replaceBoth();
  expect(readFileSync(path('a.png'), 'utf8')).toBe('new a');
  expect(readFileSync(path('b.png'), 'utf8')).toBe('new b');
  expect(readdirSync(folder).toSorted()).toEqual(['a.new', 'a.png', 'b.new', 'b.png']);
});

test('changes no file and leaves no copy when the second copy fails', () => {
  expect(replaceBoth).toThrow('ENOENT');
  expect(readFileSync(path('a.png'), 'utf8')).toBe('old a');
  expect(readdirSync(folder).toSorted()).toEqual(['a.new', 'a.png', 'b.png']);
});
