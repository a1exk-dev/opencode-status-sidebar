import { toJsPath } from './build-sources.ts';

// opencode gives these packages to a Plugin as virtual modules. The build must not leave them as bare imports.
export const HOST_IMPORTS: ReadonlySet<string> = new Set([
  'solid-js',
  'solid-js/store',
  '@opentui/solid',
  '@opentui/solid/components',
  '@opentui/core',
  '@opencode/plugin/tui',
]);

// Matches the specifier of `import … from 'x'`, `export … from 'x'`, `import 'x'`, and `import('x')`.
// The quote in group 2 must close the specifier, so both quote styles work.
const SPECIFIER = /(\bfrom\s*|\bimport\s*(?:\(\s*)?)(["'])([^"'\n]+)\2/g;

function rewriteSpecifier(specifier: string): string {
  if (HOST_IMPORTS.has(specifier)) {
    return `opentui:runtime-module:${encodeURIComponent(specifier)}`;
  }
  if (specifier.startsWith('.')) {
    return toJsPath(specifier);
  }
  return specifier;
}

export function rewriteImports(source: string): string {
  return source.replaceAll(
    SPECIFIER,
    (_match, prefix: string, quote: string, specifier: string) =>
      `${prefix}${quote}${rewriteSpecifier(specifier)}${quote}`,
  );
}
