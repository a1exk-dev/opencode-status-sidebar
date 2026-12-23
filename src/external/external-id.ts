// 2 or more parts with dots between them. The first part is not `opencode`.
const ID = /^(?!opencode\.)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

// Tells if the id can only be the id of an External Sidebar plugin. The id of a Built-in Sidebar plugin has no dot.
export const isExternalID = (id: string): boolean => ID.test(id);
