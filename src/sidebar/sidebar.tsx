import type { MouseEvent, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, ErrorBoundary, Index, Show, untrack } from 'solid-js';
import type { SidebarPlugin } from '../plugins/plugin.ts';
import type { Folded } from './rows.ts';
import { pluginRows } from './rows.ts';
import { createWidth } from './width.ts';

const EXPANDED = '▼';
// U+FE0E asks for the text form, so no font draws the mark as an emoji.
const FOLDED = '▶\uFE0E';
const LEFT_BUTTON = 0;

// The theme colors that the sidebar uses. The opencode theme has these members.
export type SidebarTheme = {
  readonly text: { readonly base: RGBA; readonly muted: RGBA };
  readonly hue: { readonly accent: { readonly 500: RGBA } };
  readonly border: { readonly base: RGBA };
};

// Each Sidebar plugin draws inside its own provider. The entry gives the Plugin Context to the Sidebar plugin through
// the provider.
export type SidebarPluginProvider = (props: { readonly children: JSX.Element }) => JSX.Element;

export type SidebarProps = {
  readonly plugins: ReadonlyArray<SidebarPlugin>;
  readonly folded: () => Folded;
  readonly onToggle: (id: string, folded: boolean) => void;
  readonly theme: SidebarTheme;
  readonly provider: SidebarPluginProvider;
};

export function Sidebar(props: SidebarProps): JSX.Element {
  const rows = createMemo(() => pluginRows(props.plugins, props.folded()));
  return (
    <Show when={rows().length > 0}>
      <box width="100%">
        <Index each={rows()}>
          {(row): JSX.Element => {
            // A fold change gives new rows with the same Sidebar plugins. Each body draws one time, and a fold
            // change does not draw the body again.
            const plugin = untrack(row).plugin;
            const block = {
              plugin,
              theme: props.theme,
              get folded(): boolean {
                return row().folded;
              },
              onToggle: (): void => {
                props.onToggle(plugin.id, !row().folded);
              },
            };
            const fallback = (error: unknown): JSX.Element => (
              <PluginBlock {...block} failure={{ error }} />
            );
            return (
              <>
                <Show when={row().ruleAbove}>
                  <Rule color={props.theme.border.base} />
                </Show>
                {/* The boundary holds the title row too, because the title row calls count and summary. */}
                <ErrorBoundary fallback={fallback}>
                  <props.provider>
                    <PluginBlock {...block} />
                  </props.provider>
                </ErrorBoundary>
              </>
            );
          }}
        </Index>
      </box>
    </Show>
  );
}

// The error of a Sidebar plugin after the Sidebar plugin throws.
type Failure = { readonly error: unknown };

// The title row and the body of one Sidebar plugin. After a failure, the block calls no function of the Sidebar plugin.
function PluginBlock(props: {
  readonly plugin: SidebarPlugin;
  readonly folded: boolean;
  readonly theme: SidebarTheme;
  readonly failure?: Failure;
  readonly onToggle: () => void;
}): JSX.Element {
  return (
    <>
      <TitleRow
        plugin={props.plugin}
        folded={props.folded}
        theme={props.theme}
        showRight={props.failure === undefined}
        onToggle={props.onToggle}
      />
      <Show when={!props.folded}>
        <text fg={props.theme.text.base}> </text>
        <box paddingLeft={2}>
          {props.failure === undefined ? (
            props.plugin.render()
          ) : (
            <PluginError error={props.failure.error} color={props.theme.text.muted} />
          )}
        </box>
        <text fg={props.theme.text.base}> </text>
      </Show>
    </>
  );
}

// The error of a Sidebar plugin that throws, in the place of its body.
function PluginError(props: { readonly error: unknown; readonly color: RGBA }): JSX.Element {
  const message = (): string =>
    props.error instanceof Error ? props.error.message : String(props.error);
  return <text fg={props.color}>Error: {message()}</text>;
}

// A rule across the full width.
function Rule(props: { readonly color: RGBA }): JSX.Element {
  const measured = createWidth(0);
  return (
    <box width="100%" onSizeChange={measured.onSizeChange}>
      <text fg={props.color}>{'─'.repeat(measured.width())}</text>
    </box>
  );
}

function TitleRow(props: {
  readonly plugin: SidebarPlugin;
  readonly folded: boolean;
  readonly theme: SidebarTheme;
  // False after a failure of the Sidebar plugin. The row then calls no function of the Sidebar plugin.
  readonly showRight: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const right = (): string =>
    props.showRight ? ((props.folded ? props.plugin.summary : props.plugin.count)?.() ?? '') : '';
  return (
    <box
      flexDirection="row"
      width="100%"
      onMouseDown={(event: MouseEvent): void => {
        if (event.button === LEFT_BUTTON) {
          props.onToggle();
        }
      }}
      onMouseOver={(): void => {
        setHover(true);
      }}
      onMouseOut={(): void => {
        setHover(false);
      }}
    >
      <text fg={hover() ? props.theme.hue.accent[500] : props.theme.text.muted}>
        {props.folded ? FOLDED : EXPANDED}
      </text>
      <text
        flexShrink={1}
        wrapMode="none"
        truncate
        fg={hover() ? props.theme.hue.accent[500] : props.theme.text.base}
      >
        <b>{` ${props.plugin.title}:`}</b>
      </text>
      <box
        flexGrow={1}
        flexShrink={0}
        flexDirection="row"
        justifyContent="flex-end"
        paddingLeft={1}
      >
        <text wrapMode="none" fg={props.theme.text.muted}>
          {right()}
        </text>
      </box>
    </box>
  );
}
