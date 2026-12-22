import { messagesBefore } from '../messages-before.ts';

// The messages that count while a revert is active: the messages before the first reverted message `revertedFrom`. With no
// revert, all messages count. After a resume, the first reverted message can be older than all of `messages`. No message
// counts then.
export function beforeRevert<Message extends { readonly id: string }>(
  messages: ReadonlyArray<Message>,
  revertedFrom: string | undefined,
): ReadonlyArray<Message> {
  return revertedFrom === undefined ? messages : (messagesBefore(messages, revertedFrom) ?? []);
}
