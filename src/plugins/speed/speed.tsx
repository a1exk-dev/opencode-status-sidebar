import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import { useParts } from '../../parts/context.ts';
import type { SessionData } from '../../session-data.ts';
import type { SidebarPlugin } from '../plugin.ts';
import { shortNumber } from '../short-number.ts';
import { lastTurnValues } from './last-turn.ts';
import type { Stats } from './stats.ts';

// Shows in the place of a value that is not there.
const NO_VALUE = '–';

// Marks TG while it is an estimate.
const ESTIMATE = '~';
// The time between 2 changes of the estimate.
const REFRESH_MS = 500;

const seconds = (ms: number | undefined): string =>
  ms === undefined ? NO_VALUE : `${(ms / 1000).toFixed(1)}s`;

const rate = (tokensPerSecond: number | undefined): string =>
  tokensPerSecond === undefined ? NO_VALUE : `${shortNumber(Math.round(tokensPerSecond))} t/s`;

const tgText = ({ tg, running }: Stats): string =>
  running && tg !== undefined ? ESTIMATE + rate(tg) : rate(tg);

// The values of the last turn now. While the turn runs, a timer reads the clock and the streamed text again. The timer
// stops when the Solid owner ends.
function createValues(session: SessionData): () => Stats {
  const [tick, setTick] = createSignal(0);
  const values = createMemo(() => {
    tick();
    return lastTurnValues(session, Date.now());
  });
  const running = createMemo(() => values().running);
  createEffect(() => {
    if (running()) {
      const timer = setInterval(() => setTick((count) => count + 1), REFRESH_MS);
      onCleanup(() => clearInterval(timer));
    }
  });
  return values;
}

// TTFT, PP, and TG of the last turn.
export function speedPlugin(session: SessionData): SidebarPlugin {
  // The Sidebar calls `render` and `summary` inside the error boundary of the Sidebar plugin. Each of them makes
  // its own values, so an error in the values stays inside that boundary, and no timer runs for a part that is hidden.
  return {
    id: 'speed',
    title: 'Speed',
    render: (): JSX.Element => {
      const values = createValues(session);
      return <Body values={values()} />;
    },
    summary: (): JSX.Element => {
      const values = createValues(session);
      // The fragment keeps the values and their timer when the text changes.
      return <>{tgText(values())}</>;
    },
  };
}

function Body(props: { readonly values: Stats }): JSX.Element {
  const parts = useParts();
  return (
    <>
      <Columns
        first={seconds(props.values.ttft)}
        second={rate(props.values.pp)}
        third={tgText(props.values)}
        color={parts.theme.text.base}
        bold
      />
      <Columns first="TTFT" second="PP" third="TG" color={parts.theme.text.muted} />
    </>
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
