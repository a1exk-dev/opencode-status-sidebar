import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import pkg from '../package.json' with { type: 'json' };
import { parseOptions } from './options.ts';
import { builtinSections } from './plugins/sidebar/registry.ts';
import type { Folded } from './plugins/sidebar/section.ts';
import type { SectionProvider, SectionsTheme } from './plugins/sidebar/sections.tsx';
import { Sections } from './plugins/sidebar/sections.tsx';
import { VersionsFooter } from './plugins/sidebar/versions.tsx';

export const PLUGIN_ID = '@a1exk-dev/opencode-tui';

type Context = Plugin.Context;

// The members of the Plugin Context that the Plugin uses. Only this module reads the Context.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'>;
  readonly theme: SectionsTheme;
  readonly storage: Pick<Context['storage'], 'store'>;
};

function withoutProvider(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

// `provider` gives the Plugin Context to each Section. The entry test has no Plugin Context, so it gives no provider.
export function start(host: Host, provider: SectionProvider = withoutProvider): () => void {
  const options = parseOptions(host.options);
  for (const message of options.warnings) {
    host.ui.toast.show({ variant: 'warning', title: 'opencode-tui', message });
  }
  const releases: Array<() => void> = [];
  if (options.sidebar) {
    // The fold state of each Section id. The store is Plugin-level, so it stays after a restart and in each project.
    const [folded, setFolded] = host.storage.store<Record<string, boolean>>('folded', {
      initial: {},
    });
    const onToggle = (id: string, next: boolean): void => {
      setFolded((draft) => {
        draft[id] = next;
      }).catch(() => {
        host.ui.toast.show({
          variant: 'error',
          title: 'opencode-tui',
          message: 'The fold state was not saved.',
        });
      });
    };
    releases.push(
      host.ui.slot({
        append: 'sidebar.content',
        render: (): JSX.Element => (
          <Sections
            sections={builtinSections}
            folded={(): Folded => folded}
            onToggle={onToggle}
            theme={host.theme}
            provider={provider}
          />
        ),
      }),
    );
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

export default Plugin.define({
  id: PLUGIN_ID,
  setup: (context) =>
    start(context, (props): JSX.Element => (
      <PluginContextProvider value={context}>{props.children}</PluginContextProvider>
    )),
});
