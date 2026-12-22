import type { SourceKind } from './skill-source.ts';

// The icon of each source. The glyphs need a Nerd Font.
export const SOURCE_GLYPHS: Readonly<Record<SourceKind, string>> = {
  user: '\u{F0013}',
  project: '\u{F0256}',
  'built-in': '\u{F01A7}',
  mcp: '\u{F1425}',
  path: '\u{F08BB}',
  url: '\u{F059F}',
};

// The icon of a skill with no known source.
export const NO_SOURCE_GLYPH = '\u{F1A27}';
