/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef } from 'react';
import { ConversionItem } from '../types';
import { convertOnMainThread } from '../utils/mainThreadConverter';

export function useImageConverter() {
  const activeWorkersRef = useRef<Record<string, Worker>>({});

  /**
   * Safe worker factory that handles sandbox/CSP failures.
   */
  const createWorker = useCallback((): Worker | null => {
    try {
      // In Vite, new Worker(new URL(...)) works natively
      return new Worker(
        new URL('../workers/converter.worker.ts', import.meta.url),
        { type: 'module' }
      );
    } catch (err) {
      console.warn('Web Worker creation failed. Falling back to Main Thread execution:', err);
      return null;
    }
  }, []);

  /**
   * Cancel an ongoing conversion for a specific item.
   */
  const cancelConversion = useCallback((id: string) => {
    const worker = activeWorkersRef.current[id];
    if (worker) {
      worker.terminate();
      delete activeWorkersRef.current[id];
    }
  }, []);

  /**
   * Terminate all ongoing conversions.
   */
  const cancelAllConversions = useCallback(() => {
    Object.keys(activeWorkersRef.current).forEach((id) => {
      activeWorkersRef.current[id].terminate();
    });
    activeWorkersRef.current = {};
  }, []);

  /**
   * Converts a single image item.
   */
  const convertItem = useCallback(
    async (
      item: ConversionItem
    ): Promise<{ blob: Blob; width: number; height: number; isFallbackUsed: boolean }> => {
      // Clean up previous active worker if any exists
      cancelConversion(item.id);

      const worker = createWorker();

      // Fallback if workers could not spawn
      if (!worker) {
        const result = await convertOnMainThread(
          item.file,
          item.format,
          item.quality,
          (item.resizeWidth || item.resizeHeight)
            ? {
                width: item.resizeWidth ? parseInt(item.resizeWidth) : 0,
                height: item.resizeHeight ? parseInt(item.resizeHeight) : 0,
                maintainRatio: item.maintainAspectRatio,
              }
            : null,
          item.rotate
        );
        return { ...result, isFallbackUsed: true };
      }

      // Track active worker for cancellation
      activeWorkersRef.current[item.id] = worker;

      return new Promise((resolve, reject) => {
        // Setup safety timeout to prevent hanging UI
        const safetyTimeout = setTimeout(async () => {
          cleanup();
          console.warn(`Worker for ${item.name} timed out. Attempting main-thread fallback.`);
          try {
            const result = await convertOnMainThread(
              item.file,
              item.format,
              item.quality,
              (item.resizeWidth || item.resizeHeight)
                ? {
                    width: item.resizeWidth ? parseInt(item.resizeWidth) : 0,
                    height: item.resizeHeight ? parseInt(item.resizeHeight) : 0,
                    maintainRatio: item.maintainAspectRatio,
                  }
                : null,
              item.rotate
            );
            resolve({ ...result, isFallbackUsed: true });
          } catch (err) {
            reject(new Error('Conversion timed out, and fallback attempt failed.'));
          }
        }, 30000); // Robust 30-second cap for huge files on slower devices

        const cleanup = () => {
          clearTimeout(safetyTimeout);
          if (activeWorkersRef.current[item.id]) {
            activeWorkersRef.current[item.id].terminate();
            delete activeWorkersRef.current[item.id];
          }
        };

        worker.onmessage = (event: MessageEvent) => {
          const { id, blob, error, fallback, width, height } = event.data;
          
          if (fallback) {
            console.warn(`Worker warning: ${error}`);
            cleanup();
            resolve({ blob, width, height, isFallbackUsed: true });
          } else if (error) {
            cleanup();
            reject(new Error(error));
          } else {
            cleanup();
            resolve({ blob, width, height, isFallbackUsed: false });
          }
        };

        worker.onerror = async (err) => {
          console.warn('Worker runtime error. Falling back to main thread:', err);
          cleanup();
          try {
            const result = await convertOnMainThread(
              item.file,
              item.format,
              item.quality,
              (item.resizeWidth || item.resizeHeight)
                ? {
                    width: item.resizeWidth ? parseInt(item.resizeWidth) : 0,
                    height: item.resizeHeight ? parseInt(item.resizeHeight) : 0,
                    maintainRatio: item.maintainAspectRatio,
                  }
                : null,
              item.rotate
            );
            resolve({ ...result, isFallbackUsed: true });
          } catch (fallbackErr: any) {
            reject(new Error(`Worker failed, and main-thread fallback failed: ${fallbackErr?.message || fallbackErr}`));
          }
        };

        // Post options to worker
        worker.postMessage({
          id: item.id,
          file: item.file,
          format: item.format,
          quality: item.quality,
          resize: (item.resizeWidth || item.resizeHeight)
            ? {
                width: item.resizeWidth ? parseInt(item.resizeWidth) : 0,
                height: item.resizeHeight ? parseInt(item.resizeHeight) : 0,
                maintainRatio: item.maintainAspectRatio,
              }
            : null,
          rotate: item.rotate,
        });
      });
    },
    [createWorker, cancelConversion]
  );

  return {
    convertItem,
    cancelConversion,
    cancelAllConversions,
    activeWorkers: activeWorkersRef.current,
  };
}
