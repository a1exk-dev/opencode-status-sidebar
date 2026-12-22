import { durationText } from './duration.ts';
import type { Host } from './host.ts';
import { oneLine } from './one-line.ts';
import type { TrackedSubagents } from './tracked-subagents.ts';
import type { WorkEvent } from './work-events.ts';

type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];

// Gives undefined for an event with no toast. The user knows about a stop, and opencode shows a toast for a failed subagent.
function toToast(event: WorkEvent): ToastOptions | undefined {
  const { label } = event;
  const name = oneLine(event.name);
  switch (event.type) {
    case 'start':
      return { title: `${label} started`, message: name, variant: 'info' };
    case 'finish': {
      const time = event.duration === undefined ? '' : ` · ${durationText(event.duration)}`;
      return { title: `${label} done`, message: `${name}${time}`, variant: 'success' };
    }
    case 'failure':
      return event.cause === undefined
        ? undefined
        : { title: `${label} failed`, message: `${name} · ${event.cause}`, variant: 'error' };
    case 'stop':
      return undefined;
  }
}

// Gives a function that shows the toast of an event immediately, when the session family of the event is on the screen.
export const showWorkToasts =
  (toast: Host['ui']['toast'], { shownFamily }: Pick<TrackedSubagents, 'shownFamily'>) =>
  (event: WorkEvent): void => {
    const options = toToast(event);
    if (options !== undefined && event.familyID === shownFamily()) {
      toast.show(options);
    }
  };
