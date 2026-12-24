import { describe, expect, test } from 'vitest';
import { inlineJsonImports } from '../scripts/inline-json.ts';

const files: Readonly<Record<string, string>> = {
  '../package.json': '{\n  "name": "x",\n  "version": "1.2.3"\n}\n',
};

function read(specifier: string): string {
  const text = files[specifier];
  if (text === undefined) {
    throw new Error(`no file ${specifier}`);
  }
  return text;
}

describe('inlineJsonImports', () => {
  test('changes a JSON default import to a constant with the JSON value', () => {
    expect(
      inlineJsonImports(
        `import pkg from '../package.json' with { type: 'json' };\nuse(pkg);`,
        read,
      ),
    ).toBe(`const pkg = {"name":"x","version":"1.2.3"};\nuse(pkg);`);
  });

  test('accepts double quotes and no spaces in the import attributes', () => {
    expect(inlineJsonImports(`import pkg from "../package.json" with {type:"json"}`, read)).toBe(
      `const pkg = {"name":"x","version":"1.2.3"};`,
    );
  });

  test('does not change an import with no JSON type', () => {
    const source = `import { x } from './a.ts';\nimport y from 'y';`;
    expect(inlineJsonImports(source, read)).toBe(source);
  });
});
