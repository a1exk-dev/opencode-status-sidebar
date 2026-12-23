// PROTOTYPE. A second External Sidebar plugin. The run changes its copy of the shared parts, so the 2 copies are different.
import { ListRow, registerSidebarPlugin, Tally, useTheme } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Plugin } from '@opencode/plugin/tui';

export default Plugin.define({
  id: 'other.builds-plugin',
  setup: (context) => {
    const { mode } = context.options as { mode?: 'create-error' | 'render-error' };
    registerSidebarPlugin(context, {
      id: 'other.builds',
      title: 'Builds',
      create: () => {
        if (mode === 'create-error') throw new Error('create failed');
        const theme = useTheme();
        return {
          summary: () => <Tally items={[{ mark: 'in-progress', count: 1 }, { mark: 'done', count: 2 }]} />,
          render: () => {
            if (mode === 'render-error') throw new Error('render failed');
            return (
              <>
                <ListRow mark="in-progress" name={{ text: 'linux', color: theme.text.base }} />
                <ListRow mark="done" name={{ text: 'macos', color: theme.text.base }} />
              </>
            );
          },
        };
      },
    });
  },
});
