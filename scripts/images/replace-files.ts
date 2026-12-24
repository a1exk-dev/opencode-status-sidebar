import { copyFileSync, renameSync, rmSync } from 'node:fs';

export interface Replacement {
  readonly from: string;
  readonly to: string;
}

// Copies each file to its target, or changes no target when a copy fails. A full disk stops a copy, but not a rename in the
// same folder. Thus the renames start only after the last copy.
export function replaceFiles(files: ReadonlyArray<Replacement>): void {
  const copies = files.map(({ from, to }) => ({ from, copy: `${to}.new`, to }));
  try {
    for (const { from, copy } of copies) {
      copyFileSync(from, copy);
    }
    for (const { copy, to } of copies) {
      renameSync(copy, to);
    }
  } finally {
    for (const { copy } of copies) {
      rmSync(copy, { force: true });
    }
  }
}
