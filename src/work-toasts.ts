import type { WidthMethod } from '@opentui/core';
import { createEffect, createRoot } from 'solid-js';
import { durationText } from './duration.ts';
import type { Host } from './host.ts';
import { oneLine } from './one-line.ts';
import { cutEnd } from './parts/cut.ts';
import { releaseAll } from './release-all.ts';
import type { SessionFamily } from './session-family.ts';
import { createToastQueue } from './toast-queue.ts';
import type { ToastOptions } from './toast.ts';
import type { ToastEvent, ToastGroup } from './waiting-work.ts';
import { createWaitingWork } from './waiting-work.ts';
import type { WorkEvent } from './work-events.ts';

// opencode wraps a message, so a long command gives a very tall toast.
const NAME_COLUMNS = 60;

// The number of names in a merged toast.
const MERGED_NAMES = 2;

// opencode shows no toast "Session failed" for these error types.
const SILENT_ERRORS: ReadonlySet<string> = new Set([
  'provider.free-limit',
  'provider.go-limit',
  'provider.go-access',
]);

const STYLES = {
  start: { word: 'started', variant: 'info' },
  finish: { word: 'done', variant: 'success' },
  failure: { word: 'failed', variant: 'error' },
} as const;

// The text after the name.
function detailOf(event: ToastEvent): string {
  switch (event.type) {
    case 'start':
      return '';
    case 'finish':
      return event.duration === undefined ? '' : ` · ${durationText(event.duration)}`;
    case 'failure':
      return event.cause === undefined ? '' : ` · ${event.cause}`;
  }
}

function toToast(events: ToastGroup, widthMethod: WidthMethod): ToastOptions {
  const [first] = events;
  const { word, variant } = STYLES[first.type];
  const nameOf = ({ name }: ToastEvent): string => cutEnd(oneLine(name), NAME_COLUMNS, widthMethod);
  if (events.length === 1) {
    return { title: `${first.label} ${word}`, message: nameOf(first) + detailOf(first), variant };
  }
  const names = events.slice(0, MERGED_NAMES).map(nameOf);
  const more = events.length > MERGED_NAMES ? ['…'] : [];
  return {
    title: `${events.length} ${first.kind}s ${word}`,
    message: [...names, ...more].join(', '),
    variant,
  };
}

// The user knows about a stop, and opencode shows a toast for a failed subagent.
const hasToast = (event: WorkEvent): event is ToastEvent =>
  event.type !== 'stop' && !(event.type === 'failure' && event.kind === 'subagent');

export type WorkToasts = {
  // Shows the toast of an event, or lets it wait, when the event is from the family of the current session.
  readonly add: (event: WorkEvent) => void;
  readonly stop: () => void;
};

export function createWorkToasts(
  {
    data,
    ui: { toast },
    renderer,
  }: Pick<Host, 'renderer'> & {
    readonly data: Pick<Host['data'], 'on'>;
    readonly ui: Pick<Host['ui'], 'toast'>;
  },
  {
    family,
    isOn,
  }: {
    readonly family: Pick<SessionFamily, 'shownFamily' | 'watch'>;
    // Notifies a Solid reader. While it gives false, no toast shows or waits.
    readonly isOn: () => boolean;
  },
): WorkToasts {
  const waiting = createWaitingWork();
  const queue = createToastQueue(toast, () => {
    const events = waiting.takeNext();
    return events && toToast(events, renderer.widthMethod);
  });
  const stopClear = createRoot((dispose) => {
    createEffect(() => {
      if (!isOn()) {
        waiting.clear();
      }
    });
    return dispose;
  });
  const stop = releaseAll([
    queue.stop,
    stopClear,
    family.watch(waiting.clear),
    // opencode shows "Session failed" for each session, also for a main session and for a different family.
    data.on('session.execution.failed', ({ data: { error } }) => {
      if (error === undefined || !SILENT_ERRORS.has(error.type)) {
        queue.hold();
      }
    }),
  ]);
  return {
    add: (event) => {
      if (event.type !== 'start') {
        waiting.removeStart(event);
      }
      if (isOn() && hasToast(event) && event.familyID === family.shownFamily()) {
        waiting.add(event);
        queue.update();
      }
    },
    stop,
  };
}
