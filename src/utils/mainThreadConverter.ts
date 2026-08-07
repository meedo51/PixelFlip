/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { encodeBMP, encodeTIFF } from './formatHelpers';

/**
 * Perform image conversion directly on the browser's main thread as a fallback.
 * Uses standard canvas and FileReader.
 */
export async function convertOnMainThread(
  file: Blob | File,
  format: string,
  quality: number,
  resize: { width: number; height: number; maintainRatio: boolean } | null,
  rotate: number
): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const srcW = img.width;
          const srcH = img.height;
          let targetW = srcW;
          let targetH = srcH;

          // Resize math
          if (resize) {
            const rw = Number(resize.width);
            const rh = Number(resize.height);
            if (resize.maintainRatio) {
              if (rw && rh) {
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

          targetW = Math.max(1, targetW);
          targetH = Math.max(1, targetH);

          // Rotate math
          const isSwapped = rotate === 90 || rotate === 270;
          const canvasW = isSwapped ? targetH : targetW;
          const canvasH = isSwapped ? targetW : targetH;

          // Main-thread Canvas
          const canvas = document.createElement('canvas');
          canvas.width = canvasW;
          canvas.height = canvasH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Failed to create canvas context');
          }

          // Enable high-quality resizing
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // Apply coordinate space translations for rotation
          ctx.translate(canvasW / 2, canvasH / 2);
          ctx.rotate((rotate * Math.PI) / 180);
          ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);

          if (format === 'image/bmp') {
            const imgData = ctx.getImageData(0, 0, canvasW, canvasH);
            const blob = encodeBMP(imgData);
            resolve({ blob, width: canvasW, height: canvasH });
          } else if (format === 'image/tiff') {
            const imgData = ctx.getImageData(0, 0, canvasW, canvasH);
            const blob = encodeTIFF(imgData);
            resolve({ blob, width: canvasW, height: canvasH });
          } else {
            // Standard formatting
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  resolve({ blob, width: canvasW, height: canvasH });
                } else {
                  // Fallback for formats not supported by this browser API
                  if (format === 'image/avif' || format === 'image/webp') {
                    // Try to output as png if avif/webp is not canvas supported
                    canvas.toBlob(
                      (fallbackBlob) => {
                        if (fallbackBlob) {
                          resolve({ blob: fallbackBlob, width: canvasW, height: canvasH });
                        } else {
                          reject(new Error(`Conversion failed, and PNG fallback failed.`));
                        }
                      },
                      'image/png'
                    );
                  } else {
                    reject(new Error(`Failed to encode canvas to ${format}.`));
                  }
                }
              },
              format,
              quality / 100
            );
          }
        } catch (err: any) {
          reject(err);
        }
      };
      
      img.onerror = () => {
        reject(new Error('Failed to parse file. The image could be corrupted or in an unsupported format.'));
      };
      
      const result = e.target?.result;
      if (typeof result === 'string') {
        img.src = result;
      } else {
        reject(new Error('FileReader did not return a string url.'));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read image source file.'));
    };
    
    reader.readAsDataURL(file);
  });
}
