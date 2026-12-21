import type { BoxRenderable, MouseEvent, RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createMemo, createSignal, ErrorBoundary, Index, Show, untrack } from 'solid-js';
import type { Folded, Section } from './section.ts';
import { sectionRows } from './section.ts';

const EXPANDED = '▼';
// U+FE0E asks for the text form, so no font draws the mark as an emoji.
const FOLDED = '▶\uFE0E';
const LEFT_BUTTON = 0;

// The theme colors that the container uses. The opencode theme has these members.
export type SectionsTheme = {
  readonly text: { readonly base: RGBA; readonly muted: RGBA };
  readonly hue: { readonly accent: { readonly 500: RGBA } };
  readonly border: { readonly base: RGBA };
};

// Each Section draws inside its own provider. The entry gives the Plugin Context to the Section with it.
export type SectionProvider = (props: { readonly children: JSX.Element }) => JSX.Element;

export type SectionsProps = {
  readonly sections: ReadonlyArray<Section>;
  readonly folded: () => Folded;
  readonly onToggle: (id: string, folded: boolean) => void;
  readonly theme: SectionsTheme;
  readonly provider: SectionProvider;
};

export function Sections(props: SectionsProps): JSX.Element {
  const rows = createMemo(() => sectionRows(props.sections, props.folded()));
  return (
    <Show when={rows().length > 0}>
      <box width="100%">
        <Index each={rows()}>
          {(row): JSX.Element => {
            // A fold change gives new rows with the same Sections. Each body draws one time, and a fold
            // change does not draw the body again.
            const section = untrack(row).section;
            const block = {
              section,
              theme: props.theme,
              get folded(): boolean {
                return row().folded;
              },
              onToggle: (): void => {
                props.onToggle(section.id, !row().folded);
              },
            };
            const fallback = (error: unknown): JSX.Element => (
              <SectionBlock {...block} failure={{ error }} />
            );
            return (
              <>
                <Show when={row().gapAbove}>
                  <text> </text>
                </Show>
                <Show when={row().ruleAbove}>
                  <Rule color={props.theme.border.base} />
                </Show>
                {/* The boundary holds the title row too, because the title row calls count and summary. */}
                <ErrorBoundary fallback={fallback}>
                  <props.provider>
                    <SectionBlock {...block} />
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

// The error of a Section after the Section throws.
type Failure = { readonly error: unknown };

// The title row and the body of one Section. After a failure, the block calls no function of the Section.
function SectionBlock(props: {
  readonly section: Section;
  readonly folded: boolean;
  readonly theme: SectionsTheme;
  readonly failure?: Failure;
  readonly onToggle: () => void;
}): JSX.Element {
  return (
    <>
      <TitleRow
        section={props.section}
        folded={props.folded}
        theme={props.theme}
        showRight={props.failure === undefined}
        onToggle={props.onToggle}
      />
      <Show when={!props.folded}>
        <text> </text>
        <box paddingLeft={2}>
          {props.failure === undefined ? (
            props.section.render()
          ) : (
            <SectionError error={props.failure.error} color={props.theme.text.muted} />
          )}
        </box>
      </Show>
    </>
  );
}

// The error of a Section that throws, in the place of its body.
function SectionError(props: { readonly error: unknown; readonly color: RGBA }): JSX.Element {
  const message = (): string =>
    props.error instanceof Error ? props.error.message : String(props.error);
  return <text fg={props.color}>Error: {message()}</text>;
}

// A rule across the full width. It measures its width, because the host gives no width to a sidebar claim.
function Rule(props: { readonly color: RGBA }): JSX.Element {
  const [width, setWidth] = createSignal(0);
  return (
    <box
      width="100%"
      onSizeChange={function (this: BoxRenderable): void {
        setWidth(this.width);
      }}
    >
      <text fg={props.color}>{'─'.repeat(width())}</text>
    </box>
  );
}

function TitleRow(props: {
  readonly section: Section;
  readonly folded: boolean;
  readonly theme: SectionsTheme;
  // False after a failure of the Section. The row then calls no function of the Section.
  readonly showRight: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const right = (): string =>
    props.showRight ? ((props.folded ? props.section.summary : props.section.count)?.() ?? '') : '';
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
        <b>{` ${props.section.title}:`}</b>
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
