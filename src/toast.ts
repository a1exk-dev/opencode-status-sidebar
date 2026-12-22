import type { Host } from './host.ts';

export type ToastOptions = Parameters<Host['ui']['toast']['show']>[0];

// The title of each toast of the Plugin.
export const TOAST_TITLE = 'opencode-status-sidebar';

// The host writes each store to disk, and a disk write can fail. The error toast names the value that the write lost.
export function toastFailedWrite(
  write: Promise<void>,
  toast: Host['ui']['toast'],
  value: string,
): void {
  write.catch(() => {
    toast.show({
      variant: 'error',
      title: TOAST_TITLE,
      message: `opencode-status-sidebar did not save ${value}.`,
    });
  });
}
