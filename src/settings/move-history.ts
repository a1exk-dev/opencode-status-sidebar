import { isDeepStrictEqual } from 'node:util';

type Ids = ReadonlyArray<string>;

export type MoveHistory = {
  // Records the move from `before` to `after` and gives the new list. A move past an absent id and a move back put that id on a
  // different side. Thus a move back gives the list before the move.
  readonly undoOrRecord: (before: Ids, after: Ids) => Ids;
};

// Remembers the moves of this start that a move back can undo. `presentIn` gives the ids of a list that are on the screen.
// `withArrived` adds the ids that arrived until now to a list.
export function createMoveHistory({
  presentIn,
  withArrived,
}: {
  readonly presentIn: (list: Ids) => Ids;
  readonly withArrived: (list: Ids) => Ids;
}): MoveHistory {
  // From the oldest to the newest.
  const moves: Array<{ readonly before: Ids; readonly after: Ids }> = [];
  return {
    undoOrRecord: (before, after) => {
      const last = moves.pop();
      // An id that arrived after the last move is in `before`, but not in the record of that move.
      if (last !== undefined && isDeepStrictEqual(withArrived(last.after), before)) {
        const undone = withArrived(last.before);
        if (isDeepStrictEqual(presentIn(undone), presentIn(after))) {
          return undone;
        }
        moves.push(last);
      } else {
        moves.length = 0;
      }
      moves.push({ before, after });
      return after;
    },
  };
}
