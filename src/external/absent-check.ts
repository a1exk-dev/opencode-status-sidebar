import type { Plugin } from '@opencode/plugin/tui';
import { TOAST_TITLE } from '../toast.ts';
import type { Entry } from './registry.ts';
import { registry } from './registry.ts';

// opencode starts the Plugins of `cli.json` before its server installs the packages of `opencode.json`. This Plugin can thus start
// many seconds after the Plugin of an author.
const CHECK_MS = 30_000;

const isName = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

// Without this Plugin, nothing examined the entry, so each value is possible.
function nameOf({ plugin }: Entry): string {
  const { title, id }: { readonly title?: unknown; readonly id?: unknown } =
    typeof plugin === 'object' && plugin !== null ? plugin : {};
  return [title, id].find(isName) ?? 'an unknown Sidebar plugin';
}

const LIST = new Intl.ListFormat('en');

// Shows 1 warning toast when this Plugin did not start in 30 seconds. All Plugins of authors together show the toast 1 time.
// The returned function stops the wait.
export function startAbsentCheck(toast: Pick<Plugin.Context['ui']['toast'], 'show'>): () => void {
  const timer = setTimeout(() => {
    const all = registry();
    if (all.checked) {
      return;
    }
    all.checked = true;
    if (all.running) {
      return;
    }
    const names = [...new Set(all.entries.map(nameOf))];
    toast.show({
      variant: 'warning',
      title: TOAST_TITLE,
      message: `${LIST.format(names)} ${names.length === 1 ? 'needs' : 'need'} opencode-status-sidebar. Install it, or turn it on in /plugins.`,
    });
  }, CHECK_MS);
  return () => {
    clearTimeout(timer);
  };
}
