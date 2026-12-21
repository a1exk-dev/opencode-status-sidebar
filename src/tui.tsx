import { Plugin } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import pkg from '../package.json' with { type: 'json' };
import { showFirstRunToast } from './first-run.ts';
import { parseOptions } from './options.ts';
import { VersionsFooter } from './plugins/sidebar/versions.tsx';

export const PLUGIN_ID = '@a1exk-dev/opencode-tui';

type Context = Plugin.Context;

// The members of the Plugin Context that the Plugin uses. Only this module reads the Context.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'>;
  readonly storage: Pick<Context['storage'], 'store'>;
};

export function start(host: Host): () => void {
  const options = parseOptions(host.options);
  for (const message of options.warnings) {
    host.ui.toast.show({ variant: 'warning', title: 'opencode-tui', message });
  }
  showFirstRunToast(host.storage, host.ui.toast);
  const releases: Array<() => void> = [];
  if (options.sidebar) {
    const versions = { opencode: host.app.version, opencodeTui: pkg.version };
    releases.push(
      host.ui.slot({
        append: 'sidebar.footer',
        render: (): JSX.Element => <VersionsFooter versions={versions} />,
      }),
    );
  }
  return () => {
    for (const release of releases) {
      release();
    }
  };
}

export default Plugin.define({ id: PLUGIN_ID, setup: (context) => start(context) });
