import type { Host, HostEvent } from './host.ts';

// The length of the text and the reasoning that each session streamed.
export type StreamedText = {
  // The streamed length of one reply. It is 0 for a reply that is not the newest reply with text in its session.
  readonly length: (sessionID: string, messageID: string) => number;
  readonly stop: () => void;
};

type Streamed = { readonly messageID: string; readonly length: number };

// Counts the text of all sessions, also of a session that is not on the screen, until `stop`. The messages give the
// speed stats only after a reply ends.
export function countStreamedText(data: Pick<Host['data'], 'on'>): StreamedText {
  // A session streams one reply at a time, so the count of its newest reply is sufficient.
  const newest = new Map<string, Streamed>();
  const count = (event: HostEvent): void => {
    if (event.type !== 'session.text.delta' && event.type !== 'session.reasoning.delta') {
      return;
    }
    const { sessionID, assistantMessageID: messageID, delta } = event.data;
    const last = newest.get(sessionID);
    const before = last?.messageID === messageID ? last.length : 0;
    newest.set(sessionID, { messageID, length: before + delta.length });
  };
  const releases = [
    data.on('session.text.delta', count),
    data.on('session.reasoning.delta', count),
  ];
  return {
    length: (sessionID, messageID) => {
      const last = newest.get(sessionID);
      return last?.messageID === messageID ? last.length : 0;
    },
    stop: () => {
      for (const release of releases) {
        release();
      }
    },
  };
}
