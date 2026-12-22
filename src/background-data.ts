import type { LoadedMessages } from './loaded-messages.ts';
import { createLoadedMessages } from './loaded-messages.ts';
import { releaseAll } from './release-all.ts';
import type { StreamedText } from './streamed-text.ts';
import { countStreamedText } from './streamed-text.ts';

// The data that the Plugin collects for all sessions, also while the Sidebar is hidden.
export type BackgroundData = {
  readonly streamed: Pick<StreamedText, 'length'>;
  readonly loaded: Pick<LoadedMessages, 'load' | 'list'>;
};

// Collects the data until `stop`.
export function collectBackgroundData(
  host: Parameters<typeof createLoadedMessages>[0],
): BackgroundData & { readonly stop: () => void } {
  const streamed = countStreamedText(host.data);
  const loaded = createLoadedMessages(host);
  return { streamed, loaded, stop: releaseAll([streamed.stop, loaded.stop]) };
}
