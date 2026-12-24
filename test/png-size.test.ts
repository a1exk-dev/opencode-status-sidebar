import { describe, expect, test } from 'vitest';
import { pngSize } from '../scripts/images/png-size.ts';

describe('pngSize', () => {
  test('reads the size from the header of a PNG file', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000002d000000195', 'hex');
    expect(pngSize(png)).toEqual({ width: 720, height: 405 });
  });

  test('gives nothing for a file that is not a PNG', () => {
    expect(pngSize(Buffer.from('<!doctype html><title>Error</title>'))).toBeUndefined();
  });
});
