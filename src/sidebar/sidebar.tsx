import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { children, createMemo, createSignal, ErrorBoundary, For, Show, untrack } from 'solid-js';
import { columnsOf } from '../columns.ts';
import type { GitState } from '../header/git-state.ts';
import { Header } from '../header/header.tsx';
import { createMovingClock } from '../parts/clock.ts';
import type { Parts } from '../parts/context.ts';
import { PartsProvider } from '../parts/context.ts';
import { onLeftClick } from '../parts/left-click.ts';
import { Rule } from '../parts/rule.tsx';
import { TitleRoomProvider } from '../parts/title-room.ts';
import type { SidebarPlugin, SidebarPluginContent } from '../plugins/plugin.ts';
import type { SidebarTheme } from '../theme.ts';
import { createWidth } from '../width.ts';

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
  // The Sidebar plugins from the top to the bottom. A new object with the same `id` is the same Sidebar plugin.
  readonly plugins: ReadonlyArray<SidebarPlugin>;
  // Tells if the Sidebar plugin with the id is folded.
  readonly folded: (id: string) => boolean;
  readonly onToggle: (id: string, folded: boolean) => void;
  readonly theme: SidebarTheme;
  // Tells if the animations of opencode are on.
  readonly animations: () => boolean;
  readonly provider: SidebarPluginProvider;
};

export function Sidebar(props: SidebarProps): JSX.Element {
  // The ids are the keys of the rows, so a Sidebar plugin keeps its open lists when the sequence changes.
  const ids = (): ReadonlyArray<string> => props.plugins.map(({ id }) => id);
  const pluginOf = (id: string): SidebarPlugin | undefined =>
    props.plugins.find((plugin) => plugin.id === id);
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
        <For each={ids()}>
          {(id, index): JSX.Element => {
            // The sessions of opencode change many times. An equal fold state draws nothing again.
            const folded = createMemo(() => props.folded(id));
            const token = createMemo(() => pluginOf(id)?.token ?? pluginOf(id)?.id);
            return (
              <>
                <Show when={index() > 0}>
                  <Rule glyph="─" color={props.theme.border.base} />
                </Show>
                <Show when={token()} keyed>
                  {/* Solid calls the function only when it has a parameter. */}
                  {(_token: unknown): JSX.Element => (
                    <PluginRow
                      plugin={untrack(() => pluginOf(id))!}
                      parts={parts}
                      folded={folded()}
                      theme={props.theme}
                      provider={props.provider}
                      onToggle={() => {
                        props.onToggle(id, !folded());
                      }}
                    />
                  )}
                </Show>
              </>
            );
          }}
        </For>
      </PartsProvider>
    </box>
  );
}

// The fold state, the click on the title row, and the colors of one Sidebar plugin.
type FoldProps = {
  readonly folded: boolean;
  readonly onToggle: () => void;
  readonly theme: SidebarTheme;
};

type PluginRowProps = FoldProps & { readonly plugin: SidebarPlugin; readonly parts: Parts };

// One Sidebar plugin inside its own provider and its own error boundary. The boundary holds the title row too, because the
// title row calls `count` and `summary`.
function PluginRow(
  props: PluginRowProps & { readonly provider: SidebarPluginProvider },
): JSX.Element {
  const fallback = (error: unknown): JSX.Element => (
    <PluginBlock {...props} title={props.plugin.title} result={{ error }} />
  );
  return (
    <ErrorBoundary fallback={fallback}>
      <props.provider>
        <CreatedPlugin {...props} />
      </props.provider>
    </ErrorBoundary>
  );
}

// Creates the content 1 time. A fold and a change of the sequence do not create it again.
function CreatedPlugin(props: PluginRowProps): JSX.Element {
  // The title row exists only after `create`, so `create` gets a function that reads the room later.
  const [room, setRoom] = createSignal<() => number>(() => Number.POSITIVE_INFINITY);
  const content = untrack(() =>
    props.plugin.create({ parts: props.parts, titleRoom: () => room()() }),
  );
  return (
    <PluginBlock
      {...props}
      title={props.plugin.title}
      result={{ content }}
      onRoom={(next) => {
        setRoom(() => next);
      }}
    />
  );
}

// The content of a Sidebar plugin, or its error after it throws. The Sidebar then calls no function of the Sidebar plugin.
type PluginResult = { readonly content: SidebarPluginContent } | { readonly error: unknown };

type PluginBlockProps = FoldProps & {
  readonly title: string;
  readonly result: PluginResult;
  readonly onRoom?: (room: () => number) => void;
};

// The title row and the body of one Sidebar plugin.
function PluginBlock(props: PluginBlockProps): JSX.Element {
  return (
    <>
      <TitleRow {...props} />
      <Show when={!props.folded}>
        <text fg={props.theme.text.base}> </text>
        <box paddingLeft={2}>
          {'content' in props.result ? (
            props.result.content.render()
          ) : (
            <PluginError error={props.result.error} color={props.theme.text.muted} />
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

function TitleRow(props: PluginBlockProps): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const renderer = useRenderer();
  // Before the first layout, the right side has no limit.
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const marker = (): string => (props.folded ? FOLDED : EXPANDED);
  const title = (): string => ` ${props.title}:`;
  const room = createMemo(() => {
    const used = columnsOf(marker() + title(), renderer.widthMethod);
    return measured.width() - used - TITLE_GAP;
  });
  props.onRoom?.(room);
  // `children` calls the function one time for each change, and also resolves a component that returns a string.
  const right = children((): JSX.Element => {
    if ('error' in props.result) {
      // A folded row hides the body with the error, so the row itself tells that there is an error.
      return props.folded ? 'Error' : '';
    }
    return (
      <TitleRoomProvider value={room}>
        {(props.folded ? props.result.content.summary : props.result.content.count)?.()}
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
