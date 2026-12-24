import { describe, expect, test } from 'vitest';
import { HOST_IMPORTS, rewriteImports } from '../scripts/rewrite-imports.ts';

describe('rewriteImports', () => {
  test.each([...HOST_IMPORTS])('changes the host import %s to its runtime-module id', (id) => {
    const rewritten = rewriteImports(`import { x } from "${id}";`);
    const prefix = 'opentui:runtime-module:';
    expect(rewritten.startsWith(`import { x } from "${prefix}`)).toBe(true);
    expect(decodeURIComponent(rewritten.slice(`import { x } from "${prefix}`.length, -2))).toBe(id);
  });

  test('encodes the slash and the at sign of a host id', () => {
    expect(rewriteImports('import a from "@opentui/solid/components";')).toBe(
      'import a from "opentui:runtime-module:%40opentui%2Fsolid%2Fcomponents";',
    );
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

  test('changes the host import and the relative import of a dynamic import', () => {
    expect(
      rewriteImports(
        'const a = await import("solid-js");\nconst b = import( \'./x.tsx\' );\nconst c = import("../y.ts");',
      ),
    ).toBe(
      'const a = await import("opentui:runtime-module:solid-js");\nconst b = import( \'./x.js\' );\nconst c = import("../y.js");',
    );
  });

  test('does not change a dynamic import of another package', () => {
    const source = 'const a = await import("zod");\nconst b = import("node:fs");';
    expect(rewriteImports(source)).toBe(source);
  });

  test('does not change a call that only has a host id as its argument', () => {
    const source = 'const a = Array.from("solid-js");\nconst b = load("solid-js");';
    expect(rewriteImports(source)).toBe(source);
  });
});
