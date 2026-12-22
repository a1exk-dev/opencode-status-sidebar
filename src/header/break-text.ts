import type { WidthMethod } from '@opentui/core';
import { columnsOf, ELLIPSIS, headOf, tailOf } from '../columns.ts';
import { cutEnd } from '../parts/cut-end.ts';

// Cuts the start of a text that is wider than `width` terminal columns.
function cutStart(text: string, width: number, widthMethod: WidthMethod): string {
  if (columnsOf(text, widthMethod) <= width) {
    return text;
  }
  const room = width - columnsOf(ELLIPSIS, widthMethod);
  return room < 0 ? '' : ELLIPSIS + tailOf(text, room, widthMethod);
}

// The rows of a branch name: 1 row, or 2 rows with a break at the last column. The second row loses its end when the
// name does not fit 2 rows.
export function breakName(name: string, width: number, widthMethod: WidthMethod): Array<string> {
  const head = headOf(name, width, widthMethod);
  return head === name ? [name] : [head, cutEnd(name.slice(head.length), width, widthMethod)];
}

// The rows of a path: 1 row, or 2 rows with a break after a slash. A folder name that does not fit 1 row breaks at the
// last column. The first row loses its start when the path does not fit 2 rows.
export function breakPath(path: string, width: number, widthMethod: WidthMethod): Array<string> {
  const fits = (text: string): boolean => columnsOf(text, widthMethod) <= width;
  if (fits(path)) {
    return [path];
  }
  // The start and the end of the folder name at an index.
  const folderAt = (index: number): { readonly start: number; readonly end: number } => {
    const slash = path.indexOf('/', index);
    return {
      start: path.lastIndexOf('/', index - 1) + 1,
      end: slash === -1 ? path.length : slash,
    };
  };

  const headEnd = headOf(path, width, widthMethod).length;
  const last = folderAt(headEnd);
  const breaksLast = last.start === 0 || !fits(path.slice(last.start, last.end));
  const afterHead = breaksLast ? headEnd : last.start;
  if (fits(path.slice(afterHead))) {
    return [path.slice(0, afterHead), path.slice(afterHead)];
  }

  // The second row holds the last folders that fit, and the first row holds the end of the text before them.
  const tailStart = path.length - tailOf(path, width, widthMethod).length;
  const first = folderAt(tailStart);
  const startsFolder = first.start === tailStart;
  const breaksFirst = first.end === path.length || !fits(path.slice(first.start, first.end));
  // A slash at the start of the tail stays on the first row, also after a folder name that does not fit 1 row.
  const startsSlash = first.end === tailStart;
  const breaksHere = startsFolder || (breaksFirst && !startsSlash);
  const beforeTail = breaksHere ? tailStart : first.end + 1;
  return [cutStart(path.slice(0, beforeTail), width, widthMethod), path.slice(beforeTail)];
}
