import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import {
  children,
  createMemo,
  createSignal,
  ErrorBoundary,
  For,
  Show,
  untrack,
} from 'solid-js';
import { columnsOf } from '../columns.ts';
import type { GitState } from '../header/git-state.ts';
import { Header } from '../header/header.tsx';
import { createMovingClock } from '../parts/clock.ts';
import type { Parts } from '../parts/context.ts';
import { PartsProvider } from '../parts/context.ts';
import { onLeftClick } from '../parts/left-click.ts';
import { Rule } from '../parts/rule.tsx';
import { TitleRoomProvider } from '../parts/title-room.ts';
import type { SidebarPlugin } from '../plugins/plugin.ts';
import { foldedNow, keepClick, shown } from '../../prototypes/m4-settings-view/settings.ts';
import { ProtoPlugin } from '../parts/long-list.tsx';
import type { SidebarTheme } from '../theme.ts';
import { createWidth } from '../width.ts';
import type { Folded } from './rows.ts';
import { pluginRows } from './rows.ts';

const EXPANDED = '▼';
// U+FE0E asks for the text form, so no font draws the marker as an emoji.
const FOLDED = '▶\uFE0E';
// The columns between the title and the right side of a title row.
const TITLE_GAP = 1;

// Each Sidebar plugin draws inside its own provider. The entry gives the Plugin Context to the Sidebar plugin through
// the provider.
export type SidebarPluginProvider = (props: { readonly children: JSX.Element }) => JSX.Element;

export type SidebarProps = {
  // The path of the session folder for the Header. It is undefined when opencode does not have the session.
  readonly path: string | undefined;
  // The git state for the Header. It is undefined when there is no repo and when there is no git result.
  readonly git: GitState | undefined;
  readonly plugins: ReadonlyArray<SidebarPlugin>;
  readonly folded: () => Folded;
  readonly onToggle: (id: string, folded: boolean) => void;
  readonly theme: SidebarTheme;
  // Tells if the animations of opencode are on.
  readonly animations: () => boolean;
  readonly provider: SidebarPluginProvider;
};

export function Sidebar(props: SidebarProps): JSX.Element {
  const rows = createMemo(() => pluginRows(shown(props.plugins), props.folded()));
  const parts: Parts = {
    clock: createMovingClock(() => props.animations()),
    get theme(): SidebarTheme {
      return props.theme;
    },
  };
  return (
    <box width="100%">
      <Header path={props.path} git={props.git} theme={props.theme} />
      <PartsProvider value={parts}>
        <For each={shown(props.plugins)}>
          {(own): JSX.Element => {
            // PROTOTYPE: rows by id, because the sequence can change.
            const row = () => rows().find((r) => r.plugin === own) ?? { plugin: own, folded: false, ruleAbove: false };
            // A fold change gives new rows with the same Sidebar plugins. Each body draws one time, and a fold
            // change does not draw the body again.
            const plugin = untrack(row).plugin;
            const block = {
              plugin,
              theme: props.theme,
              get folded(): boolean {
                return foldedNow(own.id, row().folded);
              },
              onToggle: (): void => {
                const next = !foldedNow(own.id, row().folded);
                if (!keepClick(own.id, next)) props.onToggle(plugin.id, next);
              },
            };
            const fallback = (error: unknown): JSX.Element => (
              <PluginBlock {...block} failure={{ error }} />
            );
            return (
              <>
                <Show when={row().ruleAbove}>
                  <Rule glyph="─" color={props.theme.border.base} />
                </Show>
                {/* The boundary holds the title row too, because the title row calls count and summary. */}
                <ErrorBoundary fallback={fallback}>
                  <props.provider>
                    <ProtoPlugin.Provider value={own.id}>
                      <PluginBlock {...block} />
                    </ProtoPlugin.Provider>
                  </props.provider>
                </ErrorBoundary>
              </>
            );
          }}
        </For>
      </PartsProvider>
    </box>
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
        failed={props.failure !== undefined}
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

function TitleRow(props: {
  readonly plugin: SidebarPlugin;
  readonly folded: boolean;
  readonly theme: SidebarTheme;
  // True after a failure of the Sidebar plugin. The row then calls no function of the Sidebar plugin.
  readonly failed: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const renderer = useRenderer();
  // Before the first layout, the right side has no limit.
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const marker = (): string => (props.folded ? FOLDED : EXPANDED);
  const title = (): string => ` ${props.plugin.title}:`;
  const room = createMemo(() => {
    const used = columnsOf(marker() + title(), renderer.widthMethod);
    return measured.width() - used - TITLE_GAP;
  });
  // `children` calls the function one time for each change, and also resolves a component that returns a string.
  const right = children((): JSX.Element => {
    if (props.failed) {
      // A folded row hides the body with the error, so the row itself tells that there is an error.
      return props.folded ? 'Error' : '';
    }
    return (
      <TitleRoomProvider value={room}>
        {(props.folded ? props.plugin.summary : props.plugin.count)?.()}
      </TitleRoomProvider>
    );
  });
  return (
    <box
      flexDirection="row"
      width="100%"
      onSizeChange={measured.onSizeChange}
      onMouseDown={onLeftClick(() => {
        props.onToggle();
      })}
      onMouseOver={(): void => {
        setHover(true);
      }}
      onMouseOut={(): void => {
        setHover(false);
      }}
    >
      <text fg={hover() ? props.theme.hue.accent[500] : props.theme.text.muted}>{marker()}</text>
      <text
        flexShrink={1}
        wrapMode="none"
        truncate
        fg={hover() ? props.theme.hue.accent[500] : props.theme.text.base}
      >
        <b>{title()}</b>
      </text>
      <box
        flexGrow={1}
        flexShrink={0}
        flexDirection="row"
        justifyContent="flex-end"
        paddingLeft={TITLE_GAP}
      >
        <For each={right.toArray()}>
          {(part): JSX.Element =>
            // OpenTUI does not draw a bare string in a box.
            typeof part === 'string' || typeof part === 'number' ? (
              <text wrapMode="none" fg={props.theme.text.muted}>
                {part}
              </text>
            ) : (
              part
            )
          }
        </For>
      </box>
    </box>
  );
}
