/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Mapping of MIME types to display labels/extensions
export const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/gif': 'gif',
};

export const EXT_TO_MIME: Record<string, string> = {
  'png': 'image/png',
  'jpg': 'image/jpeg',
  'jpeg': 'image/jpeg',
  'webp': 'image/webp',
  'avif': 'image/avif',
  'bmp': 'image/bmp',
  'tiff': 'image/tiff',
  'gif': 'image/gif',
};

// Formats we can OUTPUT to
export const OUTPUT_FORMATS = [
  { value: 'image/png', label: 'PNG (.png)', lossy: false },
  { value: 'image/jpeg', label: 'JPEG (.jpg)', lossy: true },
  { value: 'image/webp', label: 'WebP (.webp)', lossy: true },
  { value: 'image/avif', label: 'AVIF (.avif)', lossy: true },
  { value: 'image/bmp', label: 'BMP (.bmp)', lossy: false },
  { value: 'image/tiff', label: 'TIFF (.tiff)', lossy: false },
];

/**
 * Format bytes into readable string (KB, MB, etc.)
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Encodes ImageData directly into an uncompressed 24-bit BMP Blob client-side.
 */
export function encodeBMP(imageData: ImageData): Blob {
  const width = imageData.width;
  const height = imageData.height;
  const rowSize = Math.floor((width * 3 + 3) / 4) * 4; // Row size padded to multiple of 4 bytes
  const pixelDataSize = rowSize * height;
  const fileSize = 54 + pixelDataSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // File Header
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4D); // 'M'
  view.setUint32(2, fileSize, true); // Total file size
  view.setUint16(6, 0, true); // Reserved 1
  view.setUint16(8, 0, true); // Reserved 2
  view.setUint32(10, 54, true); // Pixel data offset (54 bytes metadata)

  // Info Header
  view.setUint32(14, 40, true); // Header size (40)
  view.setUint32(18, width, true); // Width
  view.setUint32(22, height, true); // Height (positive means bottom-up)
  view.setUint16(26, 1, true); // Planes
  view.setUint16(28, 24, true); // Bits per pixel (24-bit BGR)
  view.setUint32(30, 0, true); // Compression (0 = uncompressed BI_RGB)
  view.setUint32(34, pixelDataSize, true); // Size of pixel data
  view.setUint32(38, 2835, true); // X pixels-per-meter
  view.setUint32(42, 2835, true); // Y pixels-per-meter
  view.setUint32(46, 0, true); // Colors in color table
  view.setUint32(50, 0, true); // Important colors

  // Pixel Data (Bottom-Up format)
  const data = imageData.data;
  let offset = 54;
  for (let y = height - 1; y >= 0; y--) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      
      view.setUint8(offset++, b);
      view.setUint8(offset++, g);
      view.setUint8(offset++, r);
    }
    // Pad row to multiple of 4 bytes
    for (let p = 0; p < rowSize - width * 3; p++) {
      view.setUint8(offset++, 0);
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

/**
 * Encodes ImageData directly into an uncompressed 24-bit TIFF Blob client-side.
 */
export function encodeTIFF(imageData: ImageData): Blob {
  const width = imageData.width;
  const height = imageData.height;
  const pixelCount = width * height;
  const pixelDataSize = pixelCount * 3;
  const metadataSize = 180;
  const fileSize = metadataSize + pixelDataSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // TIFF Header
  view.setUint8(0, 0x49); // 'I'
  view.setUint8(1, 0x49); // 'I' (Little-endian byte order)
  view.setUint16(2, 42, true); // Magic constant
  view.setUint32(4, 8, true); // Offset to the first Image File Directory (IFD)

  // Number of directory entries is 12
  view.setUint16(8, 12, true);

  // Helper to write TIFF entries
  let entryOffset = 10;
  function writeEntry(tag: number, type: number, count: number, valOrOffset: number) {
    view.setUint16(entryOffset, tag, true);
    view.setUint16(entryOffset + 2, type, true);
    view.setUint32(entryOffset + 4, count, true);
    view.setUint32(entryOffset + 8, valOrOffset, true);
    entryOffset += 12;
  }

  // Tags must be sorted in ascending order!
  // 1. ImageWidth (256)
  writeEntry(256, 3, 1, width); // SHORT (3)
  // 2. ImageHeight (257)
  writeEntry(257, 3, 1, height); // SHORT (3)
  // 3. BitsPerSample (258)
  writeEntry(258, 3, 3, 158); // SHORT, 3 samples per pixel, offset to extra values (158)
  // 4. Compression (259)
  writeEntry(259, 3, 1, 1); // uncompressed
  // 5. PhotometricInterpretation (262)
  writeEntry(262, 3, 1, 2); // RGB
  // 6. StripOffsets (273)
  writeEntry(273, 4, 1, 180); // Offset to pixel data (180)
  // 7. SamplesPerPixel (277)
  writeEntry(277, 3, 1, 3); // 3 (R, G, B)
  // 8. RowsPerStrip (278)
  writeEntry(278, 4, 1, height); // height
  // 9. StripByteCounts (279)
  writeEntry(279, 4, 1, pixelDataSize); // width * height * 3
  // 10. XResolution (282)
  writeEntry(282, 5, 1, 164); // RATIONAL (5), offset 164
  // 11. YResolution (283)
  writeEntry(283, 5, 1, 172); // RATIONAL (5), offset 172
  // 12. ResolutionUnit (296)
  writeEntry(296, 3, 1, 2); // inches (2)

  // Offset to next IFD: 0 (No more images)
  view.setUint32(154, 0, true);

  // Extra values stored in values sections
  // Offset 158: BitsPerSample [8, 8, 8]
  view.setUint16(158, 8, true);
  view.setUint16(160, 8, true);
  view.setUint16(162, 8, true);

  // Offset 164: XResolution [72, 1]
  view.setUint32(164, 72, true);
  view.setUint32(168, 1, true);

  // Offset 172: YResolution [72, 1]
  view.setUint32(172, 72, true);
  view.setUint32(176, 1, true);

  // Copy Pixel Data (RGB) at offset 180
  const data = imageData.data;
  let dst = 180;
  for (let i = 0; i < pixelCount; i++) {
    const src = i * 4;
    view.setUint8(dst++, data[src]);     // Red
    view.setUint8(dst++, data[src + 1]); // Green
    view.setUint8(dst++, data[src + 2]); // Blue
  }

  return new Blob([buffer], { type: 'image/tiff' });
}
