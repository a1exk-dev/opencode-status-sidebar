import { hasGap } from '../join-messages.ts';
import type { History, Messages } from './history.ts';

// What the Plugin does while opencode holds no message of a session, but the session has messages that are not in the loaded
// ones:
// - `wait`: opencode loads the newest messages again, as for the session on the screen.
// - `load`: opencode does not load them again, as for a subagent, so the Plugin loads them. `newestCall` gives the time of the
//   newest call that started or continued the subagent. A new call tells that the subagent has new messages.
export type Following =
  | { readonly whenDropped: 'wait' }
  | { readonly whenDropped: 'load'; readonly newestCall: () => number };

// A session at one time.
export type SessionView = {
  readonly history: History;
  // The messages that opencode holds.
  readonly held: Messages;
  // True while opencode works in the session.
  readonly isRunning: boolean;
  readonly following: Following;
};

// What the Plugin knows of the message after the loaded messages:
// - `unknown`: the Plugin did not see it.
// - `follows`: no message is absent, so the next message that opencode holds directly follows the loaded messages.
// - `known`: the Plugin saw this message directly after the loaded messages. opencode can hold only messages that are not
//   loaded, for example a new prompt. The id then tells that there is no gap.
// - `unseen`: the session has or can have a message that the Plugin did not see.
type NextMessage =
  | { readonly kind: 'unknown' }
  | { readonly kind: 'follows' }
  | { readonly kind: 'known'; readonly id: string }
  | { readonly kind: 'unseen' };

// Why an unfinished reply can be complete on the server: opencode does not work in the session, or a newer message arrived.
type ReplyEnd = 'idle' | 'newer-message';

// Tells when the Plugin must load the newest messages of 1 session again.
export type Gap = {
  // The id of the message that directly follows the loaded messages, when the Plugin saw it.
  readonly nextID: () => string | undefined;
  // Tells if messages can be absent between the loaded messages and `held`.
  readonly isOpen: (messages: Messages, held: Messages) => boolean;
  // Tells if the newest loaded reply can be out of date.
  readonly isOutOfDate: (view: SessionView) => boolean;
  // Tells if the Plugin must load the newest messages again, because of a gap or because the newest reply is out of date.
  readonly mustLoad: (view: SessionView) => boolean;
  // Keeps the id of the message after the loaded messages. Call it only when `mustLoad` is false.
  readonly noteNext: (view: SessionView) => void;
  // A request for the newest messages starts.
  readonly noteRequest: (view: SessionView) => void;
  // The newest messages arrived. `isUnseen` tells that newer messages are possible.
  readonly noteResult: (isUnseen: boolean) => void;
  // A request for the newest messages failed.
  readonly noteFailure: (held: Messages) => void;
  // The session can have new messages that the Plugin does not see.
  readonly noteUnseen: () => void;
  // The Plugin follows the session again. It did not see the messages since the last time.
  readonly noteReturn: () => void;
  // opencode completed a revert, so it removed messages without a drop.
  readonly noteRevert: () => void;
  // No message is absent after the loaded messages.
  readonly close: () => void;
};

const newestCallOf = (following: Following): number =>
  following.whenDropped === 'load' ? following.newestCall() : 0;

// Tells why the newest loaded reply can be out of date. opencode ignores the events of a reply that it does not hold, so the
// loaded copy of an unfinished reply stays as it was. It is undefined when the copy is correct.
function replyEnd({ history, held, isRunning, following }: SessionView): ReplyEnd | undefined {
  if (held.length === 0 && following.whenDropped === 'wait') {
    // opencode loads the messages again.
    return undefined;
  }
  const { messages } = history;
  const reply = messages.findLast((message) => message.type === 'assistant');
  if (
    reply === undefined ||
    reply.time.completed !== undefined ||
    held.some(({ id }) => id === reply.id)
  ) {
    return undefined;
  }
  if (!isRunning) {
    return 'idle';
  }
  const newest = held.at(-1);
  return newest === undefined || messages.some(({ id }) => id === newest.id)
    ? undefined
    : 'newer-message';
}

// Tells if the state of the history permits a request for the newest messages. After a revert that removed all loaded
// messages, the next page is the newest one.
const canLoad = ({ state, oldest }: History): boolean =>
  state === 'complete' || state === 'failed' || (state === 'partial' && oldest !== undefined);

export function createGap(): Gap {
  let next: NextMessage = { kind: 'unknown' };
  // Set after a failed request for the newest messages. `oldest` is the id of the oldest message that opencode held after that.
  // While opencode holds this message, the Plugin sends no other request. It is undefined until opencode holds a message.
  let failure: { readonly oldest: string | undefined } | undefined;
  // The reason for the last request, when an unfinished reply can have that reason. A reply that a crash stopped never ends, so
  // each reason starts only 1 request.
  let lastEnd: ReplyEnd | undefined;
  // The time of the newest call for the subagent at the last request.
  let lastCall = 0;

  const nextID = (): string | undefined => (next.kind === 'known' ? next.id : undefined);
  const hasNext = (): boolean => next.kind === 'known' || next.kind === 'unseen';
  const noteUnseen = (): void => {
    if (!hasNext()) {
      next = { kind: 'unseen' };
    }
  };
  const isOpen = (messages: Messages, held: Messages): boolean =>
    next.kind !== 'follows' && hasGap({ messages, next: nextID() }, held);
  // Tells if the last request failed and opencode did not drop the messages of the session after that.
  const mustWait = (held: Messages): boolean => {
    const oldest = failure?.oldest;
    const isDropped = oldest !== undefined && !held.some(({ id }) => id === oldest);
    failure = failure === undefined || isDropped ? undefined : { oldest: held[0]?.id };
    return failure !== undefined;
  };

  return {
    nextID,
    isOpen,
    isOutOfDate: (view) => replyEnd(view) !== undefined,
    mustLoad: (view) => {
      const { history, held, isRunning, following } = view;
      if (isRunning && lastEnd === 'idle') {
        // The next end of the work is a new reason.
        lastEnd = undefined;
      }
      const hasNewCall = newestCallOf(following) > lastCall;
      if (!canLoad(history) || (!hasNewCall && mustWait(held))) {
        return false;
      }
      const end = replyEnd(view);
      if (end === undefined) {
        lastEnd = undefined;
      }
      const isDropped =
        held.length === 0 && following.whenDropped === 'load' && (hasNewCall || hasNext());
      return isDropped || end !== lastEnd || isOpen(history.messages, held);
    },
    noteNext: ({ history, held }) => {
      if (!canLoad(history) || failure !== undefined) {
        return;
      }
      const newest = history.messages.at(-1)?.id;
      const position = held.findIndex(({ id }) => id === newest);
      // With no common message, `held` starts directly after the loaded messages.
      const following = held[position + 1];
      if (following !== undefined && (position !== -1 || next.kind === 'follows')) {
        next = { kind: 'known', id: following.id };
      }
    },
    noteRequest: (view) => {
      failure = undefined;
      lastCall = newestCallOf(view.following);
      lastEnd = replyEnd(view) ?? (view.isRunning ? undefined : 'idle');
    },
    noteResult: (isUnseen) => {
      next = { kind: isUnseen ? 'unseen' : 'follows' };
    },
    noteFailure: (held) => {
      failure = { oldest: held[0]?.id };
      noteUnseen();
    },
    noteUnseen,
    noteReturn: () => {
      if (next.kind === 'follows') {
        next = { kind: 'unknown' };
      }
    },
    noteRevert: () => {
      failure = failure && { oldest: undefined };
    },
    close: () => {
      next = { kind: 'follows' };
    },
  };
}
