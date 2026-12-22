// The messages before the message `id`, or undefined when `messages` does not have that message.
export function messagesBefore<Message extends { readonly id: string }>(
  messages: ReadonlyArray<Message>,
  id: string,
): ReadonlyArray<Message> | undefined {
  const end = messages.findIndex((message) => message.id === id);
  return end === -1 ? undefined : messages.slice(0, end);
}
