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
  const fallback = (error: unknown): JSX.Element => (
    <SectionError error={error} color={props.theme.text.muted} />
  );
  return (
    <Show when={rows().length > 0}>
      <box width="100%">
        <Index each={rows()}>
          {(row): JSX.Element => {
            // A fold change gives new rows with the same Sections. Each body draws one time, and a fold
            // change does not draw it again.
            const section = untrack(row).section;
            return (
              <>
                <Show when={row().gapAbove}>
                  <text> </text>
                </Show>
                <Show when={row().ruleAbove}>
                  <Rule color={props.theme.border.base} />
                </Show>
                <TitleRow
                  section={section}
                  folded={row().folded}
                  theme={props.theme}
                  onToggle={() => {
                    props.onToggle(section.id, !row().folded);
                  }}
                />
                <Show when={!row().folded}>
                  <text> </text>
                  <box paddingLeft={2}>
                    <ErrorBoundary fallback={fallback}>
                      <props.provider>{section.render()}</props.provider>
                    </ErrorBoundary>
                  </box>
                </Show>
              </>
            );
          }}
        </Index>
      </box>
    </Show>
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
  readonly onToggle: () => void;
}): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const right = (): string =>
    (props.folded ? props.section.summary : props.section.count)?.() ?? '';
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
