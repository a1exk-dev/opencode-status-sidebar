import { describe, expect, test } from 'vitest';
import { rewriteImports } from '../scripts/rewrite-imports.ts';

describe('rewriteImports', () => {
  test.each([
    ['solid-js', 'opentui:runtime-module:solid-js'],
    ['solid-js/store', 'opentui:runtime-module:solid-js%2Fstore'],
    ['@opentui/solid', 'opentui:runtime-module:%40opentui%2Fsolid'],
    ['@opentui/solid/components', 'opentui:runtime-module:%40opentui%2Fsolid%2Fcomponents'],
    ['@opentui/core', 'opentui:runtime-module:%40opentui%2Fcore'],
    ['@opencode/plugin/tui', 'opentui:runtime-module:%40opencode%2Fplugin%2Ftui'],
  ])('changes the host import %s to its runtime-module id', (id, runtimeId) => {
    expect(rewriteImports(`import { x } from "${id}";`)).toBe(`import { x } from "${runtimeId}";`);
  });

  test('changes the host import in a side-effect import and in an export from', () => {
    expect(rewriteImports('import "solid-js";\nexport { a } from "@opentui/core";')).toBe(
      'import "opentui:runtime-module:solid-js";\nexport { a } from "opentui:runtime-module:%40opentui%2Fcore";',
    );
  });

  test.each([
    ['./x.ts', './x.js'],
    ['./x.tsx', './x.js'],
    ['../sections/git.tsx', '../sections/git.js'],
  ])('changes the relative import %s to %s', (path, expected) => {
    expect(rewriteImports(`import { y } from "${path}";`)).toBe(`import { y } from "${expected}";`);
  });

  test('does not change a package that is not a host package', () => {
    const source = 'import fs from "node:fs";\nimport { z } from "zod";';
    expect(rewriteImports(source)).toBe(source);
  });

  test('does not change a host id that is only a prefix of another package', () => {
    const source = 'import a from "solid-js-extra";\nimport b from "@opentui/core-extra";';
    expect(rewriteImports(source)).toBe(source);
  });

  test('does not change a relative import that has no .ts or .tsx extension', () => {
    const source = 'import a from "./a.js";\nimport b from "./b.json";';
    expect(rewriteImports(source)).toBe(source);
  });

  test('works with single quotes', () => {
    expect(rewriteImports("import { x } from 'solid-js'; import y from './y.tsx';")).toBe(
      "import { x } from 'opentui:runtime-module:solid-js'; import y from './y.js';",
    );
  });
});
