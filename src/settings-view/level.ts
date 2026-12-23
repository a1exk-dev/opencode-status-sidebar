import type { Row } from './row.ts';

// A key and its action, for the bottom of the dialog.
export type KeyHint = { readonly key: string; readonly action: string };

// One screen of the settings view.
export type Level = {
  // It notifies a Solid reader. It gives a minimum of 1 row.
  readonly rows: () => ReadonlyArray<Row>;
  readonly keys: ReadonlyArray<KeyHint>;
};
