import { createContext, useContext } from 'solid-js';

// The terminal columns next to the title in a title row.
const TitleRoomContext = createContext<() => number>();

// A title row puts its right side into this provider.
export const TitleRoomProvider = TitleRoomContext.Provider;

export function useTitleRoom(): () => number {
  const room = useContext(TitleRoomContext);
  if (room === undefined) {
    throw new Error('A tally must be inside a title row.');
  }
  return room;
}
