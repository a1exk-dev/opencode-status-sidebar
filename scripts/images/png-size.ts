export interface PngSize {
  readonly width: number;
  readonly height: number;
}

// A PNG file starts with 8 fixed bytes. The size is in the first chunk, IHDR.
export function pngSize(file: Buffer): PngSize | undefined {
  if (file.toString('latin1', 1, 4) !== 'PNG' || file.length < 24) {
    return undefined;
  }
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}
