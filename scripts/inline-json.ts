// Matches `import name from 'x' with { type: 'json' }`, with an optional semicolon. Both quote styles work.
const JSON_IMPORT =
  /\bimport\s+([A-Za-z_$][\w$]*)\s+from\s*(["'])([^"'\n]+)\2\s*with\s*\{\s*type\s*:\s*(["'])json\4\s*\}\s*;?/g;

// The build puts the value of each JSON import into the output, so a dist file reads no JSON file at run time.
// For example, the opencode-status-sidebar version from package.json is text in dist/tui.js.
// `read` gives the text of the file that the import specifier names.
export function inlineJsonImports(source: string, read: (specifier: string) => string): string {
  return source.replaceAll(
    JSON_IMPORT,
    (_match, name: string, _quote: string, specifier: string) =>
      `const ${name} = ${JSON.stringify(JSON.parse(read(specifier)))};`,
  );
}
