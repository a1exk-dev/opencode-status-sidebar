// PROTOTYPE. An External Sidebar plugin with ListRow, a moving Mark, a Tally, settings, and usePlugin.
import type { ExternalSidebarPlugin } from '@a1exk-dev/opencode-status-sidebar/sdk';
import {
  choiceSetting, ListRow, LongList, Mark, registerSidebarPlugin, ROW_LIMIT, rowCount, Tally, useTheme,
} from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Plugin, usePlugin } from '@opencode/plugin/tui';

const settings = {
  unit: choiceSetting<'celsius' | 'fahrenheit'>({
    label: 'Unit', help: 'The unit of the temperature.', values: ['celsius', 'fahrenheit'], default: 'celsius',
  }),
  rowLimit: ROW_LIMIT,
};
type Values = { unit: 'celsius' | 'fahrenheit'; rowLimit: number | 'all' };
const CITIES = [['Oslo', 3], ['Lima', 19], ['Rome', 12], ['Cairo', 22], ['Quito', 14]] as const;

const weather = (label: string): ExternalSidebarPlugin<Values> => ({
  id: 'acme.weather',
  title: label,
  settings,
  create: (input) => {
    // It throws when the Plugin Context of the author is not there.
    const own = usePlugin();
    const theme = useTheme();
    const degrees = (value: number) =>
      input.settings.unit() === 'celsius' ? `${value}C` : `${Math.round(value * 1.8 + 32)}F`;
    return {
      count: () => '1/5',
      summary: () => (
        <Tally
          items={[{ mark: 'done', count: 1 }, { mark: 'waiting', count: 3 }, { mark: 'in-progress', count: 1 }, { text: 'long text here', color: theme.text.muted }]}
          short={[{ mark: 'in-progress', count: 1 }, { mark: 'done', count: 1 }]}
        />
      ),
      render: () => (
        <>
          <LongList each={CITIES} limit={rowCount(input.settings.rowLimit())}>
            {([name, value]) => (
              <ListRow
                mark={name === 'Oslo' ? 'done' : name === 'Lima' ? 'in-progress' : 'waiting'}
                name={{ text: name, color: theme.text.base }}
                detail={{ text: degrees(value), color: theme.text.muted }}
              />
            )}
          </LongList>
          <box flexDirection="row">
            <Mark mark="in-progress" />
            <text fg={theme.text.muted}>{`dir ${own.data.session.get(input.sessionID())?.location.directory.split('/').at(-1)}`}</text>
          </box>
        </>
      ),
    };
  },
});

export default Plugin.define({
  id: 'acme.weather-plugin',
  setup: (context) => {
    const { delay, leave, title = 'Weather' } = context.options as { delay?: number; leave?: number; title?: string };
    const add = () => {
      const remove = registerSidebarPlugin(context, weather(title));
      if (leave !== undefined) setTimeout(remove, leave);
    };
    if (delay === undefined) {
      add();
      return;
    }
    const timer = setTimeout(add, delay);
    return () => clearTimeout(timer);
  },
});
