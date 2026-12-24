import { describe, expect, test } from 'vitest';
import { newestHeadlessShell, pngSize } from '../scripts/images/chromium.ts';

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

describe('pngSize', () => {
  test('reads the size from the header of a PNG file', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000002d000000195', 'hex');
    expect(pngSize(png)).toEqual({ width: 720, height: 405 });
  });

  test('gives nothing for a file that is not a PNG', () => {
    expect(pngSize(Buffer.from('<!doctype html><title>Error</title>'))).toBeUndefined();
  });
});
