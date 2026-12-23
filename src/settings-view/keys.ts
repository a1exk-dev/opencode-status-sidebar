import type { KeyHint } from './level.ts';

// The keys of the settings view, with the names that opencode gives them.
export const KEYS = {
  up: 'up',
  down: 'down',
  enter: 'return',
  space: 'space',
  left: 'left',
  right: 'right',
  toggle: 'x',
  moveUp: 'k',
  moveDown: 'j',
  reset: 'r',
  back: 'escape',
} as const;

const ENTER = 'enter';
const STEP = `${ENTER}/←→`;
const BACK = 'esc';

// The texts of the same keys at the bottom of the dialog. A level selects the ones that apply to it.
export const HINTS = {
  select: { key: '↑↓', action: 'select' },
  openOrChange: { key: STEP, action: 'open/change' },
  change: { key: STEP, action: 'change' },
  settings: { key: ENTER, action: 'settings' },
  toggle: { key: KEYS.toggle, action: 'on/off' },
  move: { key: `${KEYS.moveUp}/${KEYS.moveDown}`, action: 'move' },
  reset: { key: KEYS.reset, action: 'reset' },
  back: { key: BACK, action: 'back' },
  close: { key: BACK, action: 'close' },
} as const satisfies Readonly<Record<string, KeyHint>>;
