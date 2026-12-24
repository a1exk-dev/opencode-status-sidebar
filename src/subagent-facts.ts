import { isText } from './is-text.ts';

// The rows in the Sidebar and the toasts find the data of a subagent in different places. These rules are the same for both.

// Gives the first name that is not empty.
export const subagentName = (...names: ReadonlyArray<string | undefined>): string =>
  names.find(isText) ?? 'untitled';

type Times = { readonly busy?: number | undefined; readonly created?: number | undefined };

// The start of the last run. opencode gives `busy` a short time after the start of the first run.
export const runStart = ({ busy, created }: Times): number | undefined => busy ?? created;

// The length of a run. It is undefined when the start or the end is not known.
export const runDuration = (
  start: number | undefined,
  end: number | undefined,
): number | undefined => (start === undefined || end === undefined ? undefined : end - start);
