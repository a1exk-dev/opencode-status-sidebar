import { createContext, useContext } from 'solid-js';

// The terminal columns next to the title in a title row.
const TitleRoomContext = createContext<() => number>();

// A title row puts its right side into this provider.
export const TitleRoomProvider = TitleRoomContext.Provider;

// Outside a title row, there is no limit.
export function useTitleRoom(): () => number {
  return useContext(TitleRoomContext) ?? ((): number => Number.POSITIVE_INFINITY);
}
