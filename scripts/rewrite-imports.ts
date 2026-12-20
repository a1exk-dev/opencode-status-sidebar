// opencode gives these packages to a Plugin as virtual modules. The build must not leave them as bare imports.
const HOST_IMPORTS = new Set([
  'solid-js',
  'solid-js/store',
  '@opentui/solid',
  '@opentui/solid/components',
  '@opentui/core',
  '@opencode/plugin/tui',
]);

// Matches the specifier of `import … from 'x'`, `import 'x'`, and `export … from 'x'`.
// The quote in group 2 must close the specifier, so both quote styles work.
const SPECIFIER = /(\b(?:from|import)\s*)(["'])([^"'\n]+)\2/g;

function rewriteSpecifier(specifier: string): string {
  if (HOST_IMPORTS.has(specifier)) {
    return `opentui:runtime-module:${encodeURIComponent(specifier)}`;
  }
  if (specifier.startsWith('.')) {
    return specifier.replace(/\.tsx?$/, '.js');
  }
  return specifier;
}

export function rewriteImports(source: string): string {
  return source.replaceAll(
    SPECIFIER,
    (_match, lead: string, quote: string, specifier: string) =>
      `${lead}${quote}${rewriteSpecifier(specifier)}${quote}`,
  );
}
