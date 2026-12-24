import type { WorkEvent } from './work-events.ts';

// The events with a toast.
export type ToastEvent = WorkEvent & { readonly type: 'start' | 'finish' | 'failure' };

// The events of 1 toast. All of them have the same kind and the same type.
export type ToastGroup = readonly [ToastEvent, ...ReadonlyArray<ToastEvent>];

export type WaitingWork = {
  readonly add: (event: ToastEvent) => void;
  // Removes the waiting start of the subagent or the shell of an event.
  readonly removeStart: (event: WorkEvent) => void;
  // Removes and gives the events of the next toast.
  readonly takeNext: () => ToastGroup | undefined;
  readonly clear: () => void;
};

// The user sees a problem first.
const SEQUENCE: ReadonlyArray<ToastEvent['type']> = ['failure', 'finish', 'start'];

const isSameToast = (a: ToastEvent, b: WorkEvent): boolean =>
  a.kind === b.kind && a.type === b.type;

// Holds the events that wait for their toast, from the oldest to the newest.
export function createWaitingWork(): WaitingWork {
  let waiting: ReadonlyArray<ToastEvent> = [];
  return {
    add: (event) => {
      const isRepeated = (other: ToastEvent): boolean =>
        isSameToast(other, event) && other.id === event.id;
      // A subagent can finish 2 times in a short time. The toast then has only its last run.
      waiting = waiting.some(isRepeated)
        ? waiting.map((other) => (isRepeated(other) ? event : other))
        : [...waiting, event];
    },
    removeStart: ({ kind, id }) => {
      waiting = waiting.filter(
        (other) => other.type !== 'start' || other.kind !== kind || other.id !== id,
      );
    },
    takeNext: () => {
      const first = SEQUENCE.map((type) => waiting.find((event) => event.type === type)).find(
        (event) => event !== undefined,
      );
      if (first === undefined) {
        return undefined;
      }
      const rest = waiting.filter((event) => event !== first && isSameToast(event, first));
      waiting = waiting.filter((event) => !isSameToast(event, first));
      return [first, ...rest];
    },
    clear: () => {
      waiting = [];
    },
  };
}
