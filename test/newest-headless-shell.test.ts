import { describe, expect, test } from 'vitest';
import { newestHeadlessShell } from '../scripts/images/newest-headless-shell.ts';

describe('newestHeadlessShell', () => {
  test('selects the highest revision, also with a different number of digits', () => {
    expect(
      newestHeadlessShell([
        'chromium-1300',
        'chromium_headless_shell-999',
        'chromium_headless_shell-1246',
        'ffmpeg-1011',
      ]),
    ).toBe('chromium_headless_shell-1246');
  });

  test('gives nothing when Playwright has no headless shell', () => {
    expect(newestHeadlessShell(['chromium-1300', 'ffmpeg-1011'])).toBeUndefined();
  });
});
