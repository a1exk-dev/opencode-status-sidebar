const twoDigits = (value: number): string => String(value).padStart(2, '0');

// The short form of a time in milliseconds, for example `42s`, `1m 15s`, or `1h 05m`. A negative time gives `0s`, because the
// clocks of the server and of the TUI can disagree.
export function durationText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) {
    return `${seconds}s`;
  }
  return minutes < 60
    ? `${minutes}m ${twoDigits(seconds % 60)}s`
    : `${Math.floor(minutes / 60)}h ${twoDigits(minutes % 60)}m`;
}
