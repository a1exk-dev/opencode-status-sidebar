import type { SettingValue } from '../settings/setting.ts';
import type { SettingEditor } from '../settings/settings.ts';

export type Tone = 'on' | 'off' | 'plain' | 'muted';

type RowValue = { readonly text: string; readonly tone: Tone };

// One row of a level. The view knows no setting: a row gives all texts and all actions. A level must give the same object for a
// row each time, because the view draws a new row for a new object.
export type Row = {
  // It is unique in its level. The view keeps the selected row by its id.
  readonly id: string;
  readonly label: string;
  // The text below the list while the row is selected. The dialog has space for 56 columns.
  readonly help: () => string;
  readonly value: () => RowValue;
  // Runs with `enter`, `space`, and a click on the row.
  readonly enter: () => void;
  // Runs with `←`, `→`, and a click on `‹` or `›`. A row without it does not show the 2 signs.
  readonly step?: (direction: 1 | -1) => void;
  // The on and off of the Sidebar plugin of the row. `x` and a click on the eye run it. A row without it has no eye.
  readonly toggle?: { readonly isOn: () => boolean; readonly run: () => void };
  // Moves the row 1 step up (-1) or down (1). `k`, `j`, and a click on `▲` or `▼` run it. A row without it does not show the 2
  // signs.
  readonly move?: (direction: 1 | -1) => void;
  // Cancels the question of the row. It runs with `esc` and when the user selects a different row. It gives false with no
  // question, and `esc` then goes 1 level back.
  readonly cancel?: () => boolean;
  // A row without it has no mark, and `r` does nothing.
  readonly change?: {
    readonly changed: () => boolean;
    // The text after `• changed, `.
    readonly note: () => string;
    readonly reset: () => void;
  };
};

const toneOf = (value: SettingValue): Tone => {
  if (typeof value !== 'boolean') {
    return 'plain';
  }
  return value ? 'on' : 'off';
};

export const valueText = (value: SettingValue): string => {
  const tone = toneOf(value);
  return tone === 'plain' ? String(value) : tone;
};

// The value of a row that opens a level.
export const levelValue = (text: string): RowValue => ({ text: `${text} ›`, tone: 'muted' });

// Tells which value a reset gives, and its place.
export const resetNote = ({ resetTo }: Pick<SettingEditor, 'resetTo'>): string =>
  `reset: ${valueText(resetTo.value)} (${resetTo.place})`;

// The row of 1 setting. All its texts and values come from the declaration of the setting.
export const settingRow = (id: string, editor: SettingEditor): Row => ({
  id,
  label: editor.label,
  help: () => editor.help,
  value: () => ({ text: valueText(editor.value()), tone: toneOf(editor.value()) }),
  enter: () => {
    editor.step(1);
  },
  step: editor.step,
  change: {
    changed: editor.changed,
    note: () => resetNote(editor),
    reset: editor.reset,
  },
});
