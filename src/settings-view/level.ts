import type { Row } from './row.ts';

// A key and its action, for the bottom of the dialog.
export type KeyHint = { readonly key: string; readonly action: string };

// One screen of the settings view.
export type Level = {
  // The name in the title row.
  readonly title: string;
  // It notifies a Solid reader. It gives a minimum of 1 row.
  readonly rows: () => ReadonlyArray<Row>;
  readonly keys: ReadonlyArray<KeyHint>;
  // It notifies a Solid reader. The view goes back when it gives false. A level without it stays until the user goes back.
  readonly isPresent?: () => boolean;
};

// Shows a level below the current one.
export type OpenLevel = (level: Level) => void;
