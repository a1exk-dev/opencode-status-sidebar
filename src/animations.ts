import type { Host } from './host.ts';

type Command = ReturnType<Host['keymap']['commands']>[number];

const TOGGLE_ID = 'app.toggle.animations';
// opencode shows this title only when the animations are off.
const OFF_TITLE = 'Enable animations';

// Tells if the animations of opencode are on. The Plugin Context has no member for this setting, so the title of the
// opencode command gives it. The title is display text. Thus a missing command or an unknown title means on.
export function animationsOn(commands: ReadonlyArray<Pick<Command, 'id' | 'title'>>): boolean {
  return !commands.some((command) => command.id === TOGGLE_ID && command.title === OFF_TITLE);
}
