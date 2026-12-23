import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, Index, onCleanup, Show } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import type { SessionData } from '../../session-data.ts';
import type { NoValues } from '../../settings/setting.ts';
import { createWidth } from '../../width.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { shortNumber } from '../short-number.ts';
import type { Bars } from './chart.ts';
import { CHART_ROWS, chartRows } from './chart.ts';
import type { SpeedValues } from './speed-values.ts';
import { speedValues } from './speed-values.ts';
import type { Stats } from './stats.ts';

// Shows in the place of a value that is not there.
const NO_VALUE = '–';

// Marks TG while it is an estimate.
const ESTIMATE = '~';
// The time between 2 changes of the estimate.
const REFRESH_MS = 500;
// With 1 bar, the chart has nothing to compare.
const MIN_BARS = 2;

const seconds = (ms: number | undefined): string =>
  ms === undefined ? NO_VALUE : `${(ms / 1000).toFixed(1)}s`;

const rate = (tokensPerSecond: number | undefined): string =>
  tokensPerSecond === undefined ? NO_VALUE : `${shortNumber(Math.round(tokensPerSecond))} t/s`;

const tgText = ({ tg, running }: Stats): string =>
  running && tg !== undefined ? ESTIMATE + rate(tg) : rate(tg);

// The values of the session now. While the turn runs, a timer reads the clock and the streamed text again. The timer
// stops when the Solid owner ends.
function createValues(session: SessionData): () => SpeedValues {
  const [tick, setTick] = createSignal(0);
  const values = createMemo(() => {
    tick();
    return speedValues(session, Date.now());
  });
  const running = createMemo(() => values().last.running);
  createEffect(() => {
    if (running()) {
      const timer = setInterval(() => setTick((count) => count + 1), REFRESH_MS);
      onCleanup(() => clearInterval(timer));
    }
  });
  return values;
}

// TTFT, PP, and TG of the last turn, and a chart of TG for the last turns.
export const speedPlugin: SidebarPlugin<NoValues, { readonly session: SessionData }> = {
  id: 'speed',
  title: 'Speed',
  create: ({ session }) => {
    session.ask('olderMessages');
    // The Sidebar calls `render` and `summary` inside the error boundary of the Sidebar plugin. Each of them makes its own
    // values, so an error in the values stays inside that boundary. No timer runs for a part that is hidden.
    return {
      render: (): JSX.Element => {
        const values = createValues(session);
        return <Body values={values()} />;
      },
      summary: (): JSX.Element => {
        const values = createValues(session);
        // The fragment keeps the values and their timer when the text changes.
        return <>{tgText(values().last)}</>;
      },
    };
  },
};

function Body(props: { readonly values: SpeedValues }): JSX.Element {
  const parts = useParts();
  return (
    <>
      <Columns
        first={seconds(props.values.last.ttft)}
        second={rate(props.values.last.pp)}
        third={tgText(props.values.last)}
        color={parts.theme.text.base}
        bold
      />
      <Columns first="TTFT" second="PP" third="TG" color={parts.theme.text.muted} />
      <Show when={props.values.bars.speeds.length >= MIN_BARS}>
        <Chart bars={props.values.bars} />
      </Show>
    </>
  );
}

// The bars start at the left edge, and the scale is at the right edge. A blank row is above the chart.
function Chart(props: { readonly bars: Bars }): JSX.Element {
  const parts = useParts();
  const measured = createWidth(0);
  const rows = createMemo(() => chartRows(props.bars, measured.width()));
  return (
    <box width="100%" height={CHART_ROWS} marginTop={1} onSizeChange={measured.onSizeChange}>
      <Index each={rows()}>
        {(row): JSX.Element => (
          <box flexDirection="row" width="100%" height={1}>
            <RowPart text={row().older} color={parts.theme.text.muted} />
            <RowPart text={row().last} color={parts.theme.hue.accent[500]} />
            <box flexGrow={1} />
            <RowPart text={row().scale} color={parts.theme.text.faint} />
          </box>
        )}
      </Index>
    </box>
  );
}

// OpenTUI draws an empty text as 1 column, so an empty part draws nothing.
function RowPart(props: { readonly text: string; readonly color: RGBA }): JSX.Element {
  return (
    <Show when={props.text !== ''}>
      <text flexShrink={0} wrapMode="none" fg={props.color}>
        {props.text}
      </text>
    </Show>
  );
}

// One row: the first text starts at the left edge, the second is in the center, and the third ends at the right edge.
function Columns(props: {
  readonly first: string;
  readonly second: string;
  readonly third: string;
  readonly color: RGBA;
  readonly bold?: boolean;
}): JSX.Element {
  const cell = (text: () => string): JSX.Element => (
    <text flexShrink={0} wrapMode="none" fg={props.color}>
      {props.bold === true ? <b>{text()}</b> : text()}
    </text>
  );
  return (
    <box flexDirection="row" width="100%" height={1}>
      {/* The 2 sides have equal widths, so the second text is in the center of the row. */}
      <box flexDirection="row" flexGrow={1} flexBasis={0}>
        {cell(() => props.first)}
      </box>
      {cell(() => props.second)}
      <box flexDirection="row" flexGrow={1} flexBasis={0} justifyContent="flex-end">
        {cell(() => props.third)}
      </box>
    </box>
  );
}
