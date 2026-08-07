/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Custom self-contained encoders for the worker environment
function encodeBMP(imageData: ImageData): Blob {
  const width = imageData.width;
  const height = imageData.height;
  const rowSize = Math.floor((width * 3 + 3) / 4) * 4;
  const pixelDataSize = rowSize * height;
  const fileSize = 54 + pixelDataSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // File Header
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4D); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, 0, true);
  view.setUint32(10, 54, true);

  // Info Header
  view.setUint32(14, 40, true);
  view.setUint32(18, width, true);
  view.setUint32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(30, 0, true);
  view.setUint32(34, pixelDataSize, true);
  view.setUint32(38, 2835, true);
  view.setUint32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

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
    for (let p = 0; p < rowSize - width * 3; p++) {
      view.setUint8(offset++, 0);
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

function encodeTIFF(imageData: ImageData): Blob {
  const width = imageData.width;
  const height = imageData.height;
  const pixelCount = width * height;
  const pixelDataSize = pixelCount * 3;
  const metadataSize = 180;
  const fileSize = metadataSize + pixelDataSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  view.setUint8(0, 0x49); // 'I'
  view.setUint8(1, 0x49); // 'I' (Little-endian)
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);

  view.setUint16(8, 12, true);

  let entryOffset = 10;
  function writeEntry(tag: number, type: number, count: number, valOrOffset: number) {
    view.setUint16(entryOffset, tag, true);
    view.setUint16(entryOffset + 2, type, true);
    view.setUint32(entryOffset + 4, count, true);
    view.setUint32(entryOffset + 8, valOrOffset, true);
    entryOffset += 12;
  }

  writeEntry(256, 3, 1, width);
  writeEntry(257, 3, 1, height);
  writeEntry(258, 3, 3, 158);
  writeEntry(259, 3, 1, 1);
  writeEntry(262, 3, 1, 2);
  writeEntry(273, 4, 1, 180);
  writeEntry(277, 3, 1, 3);
  writeEntry(278, 4, 1, height);
  writeEntry(279, 4, 1, pixelDataSize);
  writeEntry(282, 5, 1, 164);
  writeEntry(283, 5, 1, 172);
  writeEntry(296, 3, 1, 2);

  view.setUint32(154, 0, true);

  view.setUint16(158, 8, true);
  view.setUint16(160, 8, true);
  view.setUint16(162, 8, true);

  view.setUint32(164, 72, true);
  view.setUint32(168, 1, true);

  view.setUint32(172, 72, true);
  view.setUint32(176, 1, true);

  const data = imageData.data;
  let dst = 180;
  for (let i = 0; i < pixelCount; i++) {
    const src = i * 4;
    view.setUint8(dst++, data[src]);     // R
    view.setUint8(dst++, data[src + 1]); // G
    view.setUint8(dst++, data[src + 2]); // B
  }

  return new Blob([buffer], { type: 'image/tiff' });
}

// Listen to message from main thread
self.onmessage = async (event: MessageEvent) => {
  const { id, file, format, quality, resize, rotate } = event.data;

  try {
    // 1. Convert source file to ImageBitmap
    let imageBitmap: ImageBitmap;
    try {
      imageBitmap = await createImageBitmap(file);
    } catch (err: any) {
      throw new Error(`Failed to decode image file: ${err?.message || err}`);
    }

    const srcW = imageBitmap.width;
    const srcH = imageBitmap.height;

    // 2. Calculate sizes based on resize rules
    let targetW = srcW;
    let targetH = srcH;

    if (resize) {
      const rw = Number(resize.width);
      const rh = Number(resize.height);

      if (resize.maintainRatio) {
        if (rw && rh) {
          // If both supplied, maintain ratio based on the limiting dimension
          const ratio = Math.min(rw / srcW, rh / srcH);
          targetW = Math.round(srcW * ratio);
          targetH = Math.round(srcH * ratio);
        } else if (rw) {
          targetW = rw;
          targetH = Math.round(srcH * (rw / srcW));
        } else if (rh) {
          targetH = rh;
          targetW = Math.round(srcW * (rh / srcH));
        }
      } else {
        targetW = rw || srcW;
        targetH = rh || srcH;
      }
    }

    // Ensure safe dimensions
    targetW = Math.max(1, targetW);
    targetH = Math.max(1, targetH);

    // 3. Setup dimensions considering rotation
    const isSwapped = rotate === 90 || rotate === 270;
    const canvasW = isSwapped ? targetH : targetW;
    const canvasH = isSwapped ? targetW : targetH;

    // 4. Create OffscreenCanvas
    // Check if OffscreenCanvas is supported in this context
    if (typeof OffscreenCanvas === 'undefined') {
      throw new Error('OffscreenCanvas is not supported in this browser worker environment.');
    }

    const canvas = new OffscreenCanvas(canvasW, canvasH);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2D context for OffscreenCanvas');
    }

    // Enable high-quality resizing
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 5. Apply transformations & rotation
    ctx.translate(canvasW / 2, canvasH / 2);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.drawImage(imageBitmap, -targetW / 2, -targetH / 2, targetW, targetH);

    // Clean up bitmap
    imageBitmap.close();

    // 6. Output conversion logic
    let outputBlob: Blob;

    if (format === 'image/bmp') {
      // Custom BMP
      const imageData = ctx.getImageData(0, 0, canvasW, canvasH);
      outputBlob = encodeBMP(imageData);
    } else if (format === 'image/tiff') {
      // Custom TIFF
      const imageData = ctx.getImageData(0, 0, canvasW, canvasH);
      outputBlob = encodeTIFF(imageData);
    } else {
      // Native formats via convertToBlob (PNG, JPEG, WebP, AVIF)
      const q = quality / 100;
      try {
        outputBlob = await canvas.convertToBlob({
          type: format,
          quality: q,
        });
      } catch (err) {
        // Fallback for formats not fully supported by this browser's convertToBlob
        if (format === 'image/avif' || format === 'image/webp') {
          // If AVIF or WebP conversion fails, fallback to PNG
          outputBlob = await canvas.convertToBlob({ type: 'image/png' });
          // Send a warning along with it
          (self as any).postMessage({
            id,
            blob: outputBlob,
            error: `Your browser does not support exporting to ${format.split('/')[1].toUpperCase()}. Fell back to PNG.`,
            fallback: true,
            width: canvasW,
            height: canvasH,
          });
          return;
        } else {
          throw err;
        }
      }
    }

    // 7. Send result back
    (self as any).postMessage({
      id,
      blob: outputBlob,
      width: canvasW,
      height: canvasH,
    });
  } catch (error: any) {
    (self as any).postMessage({
      id,
      error: error?.message || 'Unknown compilation error during conversion',
    });
  }
};
