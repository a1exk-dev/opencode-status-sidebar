import { createSignal } from 'solid-js';
import type { SettingsEditor } from '../settings/settings.ts';
import type { Level, OpenLevel } from './level.ts';
import { pluginsLevel } from './plugin-levels.ts';
import type { Row } from './row.ts';
import { opensLevel, settingRow } from './row.ts';

type PluginsEditor = Pick<SettingsEditor, 'plugins' | 'sequence'>;

const pluginsRow = (edit: PluginsEditor, open: OpenLevel): Row => ({
  id: 'plugins',
  label: 'Sidebar plugins',
  help: () => 'On and off, the sequence, and the settings of each one.',
  value: () => {
    const { plugins } = edit;
    const on = plugins.filter(({ enabled }) => enabled.value() === true);
    return opensLevel(`${on.length}/${plugins.length}`);
  },
  enter: () => {
    open(pluginsLevel(edit, open));
  },
});

// The level `Plugins` changes the sequence, so this row opens the same level as the row above it.
const sequenceRow = (edit: PluginsEditor, open: OpenLevel): Row => {
  const { changed, resetTo, reset } = edit.sequence;
  return {
    id: 'sequence',
    label: 'Sequence',
    help: () => 'k and j in the list move a Sidebar plugin.',
    value: () => opensLevel(changed() ? 'changed' : 'default'),
    enter: () => {
      open(pluginsLevel(edit, open));
    },
    change: {
      changed,
      // The ids of the sequence do not fit in the dialog.
      note: () =>
        `reset: ${resetTo.place === 'default' ? 'the default sequence' : 'the sequence of cli.json'}`,
      reset,
    },
  };
};

// The user cannot undo this reset, so the first `enter` only asks.
const resetAllRow = ({ changedCount, reset }: SettingsEditor['all']): Row => {
  const [hasAsked, setHasAsked] = createSignal(false);
  // The end of the write also ends the question, because `enter` can ask again before the end of the write.
  const isAsking = (): boolean => hasAsked() && changedCount() > 0;
  return {
    id: 'resetAll',
    label: 'Reset all',
    help: () => 'Deletes all saved settings. cli.json does not change.',
    value: () =>
      isAsking()
        ? { text: `enter: reset ${changedCount()}, esc: cancel`, tone: 'plain' }
        : { text: `${changedCount()} changed`, tone: 'muted' },
    enter: () => {
      if (isAsking()) {
        reset();
        setHasAsked(false);
      } else if (changedCount() > 0) {
        setHasAsked(true);
      }
    },
    cancel: () => {
      const wasAsking = isAsking();
      setHasAsked(false);
      return wasAsking;
    },
  };
};

export function topLevel(edit: SettingsEditor, open: OpenLevel): Level {
  const rows = [
    pluginsRow(edit, open),
    sequenceRow(edit, open),
    settingRow('sidebar', edit.sidebar),
    settingRow('sidebarMode', edit.sidebarMode),
    resetAllRow(edit.all),
  ];
  return {
    title: 'Status sidebar settings',
    rows: () => rows,
    keys: [
      { key: '↑↓', action: 'select' },
      { key: 'enter/←→', action: 'open/change' },
      { key: 'r', action: 'reset' },
      { key: 'esc', action: 'close' },
    ],
  };
}
