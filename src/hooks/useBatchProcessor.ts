/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useEffect } from 'react';
import { ConversionItem, HistoryItem } from '../types';
import { useImageConverter } from './useImageConverter';

const MAX_QUEUE_SIZE = 10;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const HISTORY_STORAGE_KEY = 'image_converter_history';

function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    // Basic safety for standard formats
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0 }); // Fallback if cannot load
    };
    img.src = url;
  });
}

export function useBatchProcessor() {
  const [items, setItems] = useState<ConversionItem[]>([]);
  const [globalFormat, setGlobalFormat] = useState<string>('image/png');
  const [globalQuality, setGlobalQuality] = useState<number>(90);
  const [globalRotate, setGlobalRotate] = useState<number>(0);
  const [globalStripExif, setGlobalStripExif] = useState<boolean>(true);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);

  const { convertItem, cancelConversion, cancelAllConversions } = useImageConverter();

  // Load history from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (stored) {
        setHistory(JSON.parse(stored));
      }
    } catch (err) {
      console.warn('Failed to load history from LocalStorage:', err);
    }
  }, []);

  // Save history helper
  const addToHistory = useCallback((name: string, fromFormat: string, toFormat: string, originalSize: number, convertedSize: number) => {
    setHistory((prev) => {
      const newItem: HistoryItem = {
        id: crypto.randomUUID(),
        name,
        fromFormat: fromFormat || 'Unknown',
        toFormat,
        originalSize,
        convertedSize,
        timestamp: new Date().toLocaleTimeString(),
      };
      const updated = [newItem, ...prev].slice(0, 5); // Keep last 5 entries
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      } catch (err) {
        console.warn('Failed to save history to LocalStorage:', err);
      }
      return updated;
    });
  }, []);

  /**
   * Adds files to the conversion queue.
   */
  const addFiles = useCallback(async (files: File[]) => {
    setQueueError(null);
    const incomingCount = files.length;
    let allowedFiles = [...files];

    // Count non-completed files in current queue
    const currentQueueCount = items.length;
    if (currentQueueCount + incomingCount > MAX_QUEUE_SIZE) {
      const availableSpace = MAX_QUEUE_SIZE - currentQueueCount;
      if (availableSpace <= 0) {
        setQueueError(`Queue is full! Maximum limit is ${MAX_QUEUE_SIZE} images.`);
        return;
      } else {
        allowedFiles = files.slice(0, availableSpace);
        setQueueError(`Only added the first ${availableSpace} files. Max ${MAX_QUEUE_SIZE} images queue limit reached.`);
      }
    }

    const newItems: ConversionItem[] = [];

    for (const file of allowedFiles) {
      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      
      // Default configurations
      const format = globalFormat;
      const quality = globalQuality;
      const rotate = globalRotate;
      const stripExif = globalStripExif;

      let dimensions = { width: 0, height: 0 };
      let initialStatus: 'idle' | 'failed' = 'idle';
      let errorMsg = '';

      // Validate single file size
      if (file.size > MAX_FILE_SIZE) {
        initialStatus = 'failed';
        errorMsg = 'File size exceeds the 50MB limit.';
      } else {
        dimensions = await getImageDimensions(file);
      }

      newItems.push({
        id,
        file,
        name: file.name,
        originalSize: file.size,
        originalWidth: dimensions.width,
        originalHeight: dimensions.height,
        originalType: file.type || 'image/unknown',
        previewUrl,
        format,
        quality,
        resizeWidth: dimensions.width > 0 ? String(dimensions.width) : '',
        resizeHeight: dimensions.height > 0 ? String(dimensions.height) : '',
        maintainAspectRatio: true,
        rotate,
        stripExif,
        status: initialStatus,
        progress: 0,
        error: errorMsg || undefined,
      });
    }

    setItems((prev) => [...prev, ...newItems]);
  }, [items.length, globalFormat, globalQuality, globalRotate]);

  /**
   * Update settings for an individual item
   */
  const updateItemOption = useCallback((id: string, options: Partial<ConversionItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...options };

        // Handle aspect ratio sync inside updating logic if requested
        if (item.maintainAspectRatio && updated.originalWidth && updated.originalHeight) {
          if (options.resizeWidth !== undefined && options.resizeWidth !== item.resizeWidth) {
            const numW = parseFloat(options.resizeWidth);
            if (!isNaN(numW) && numW > 0) {
              const ratio = item.originalHeight / item.originalWidth;
              updated.resizeHeight = String(Math.round(numW * ratio));
            } else if (options.resizeWidth === '') {
              updated.resizeHeight = '';
            }
          } else if (options.resizeHeight !== undefined && options.resizeHeight !== item.resizeHeight) {
            const numH = parseFloat(options.resizeHeight);
            if (!isNaN(numH) && numH > 0) {
              const ratio = item.originalWidth / item.originalHeight;
              updated.resizeWidth = String(Math.round(numH * ratio));
            } else if (options.resizeHeight === '') {
              updated.resizeWidth = '';
            }
          }
        }
        return updated;
      })
    );
  }, []);

  /**
   * Remove individual item
   */
  const removeItem = useCallback((id: string) => {
    cancelConversion(id);
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        if (target.previewUrl) URL.revokeObjectURL(target.previewUrl);
        if (target.convertedUrl) URL.revokeObjectURL(target.convertedUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, [cancelConversion]);

  /**
   * Safe clean batch queue
   */
  const clearQueue = useCallback(() => {
    cancelAllConversions();
    items.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl);
    });
    setItems([]);
    setQueueError(null);
  }, [items, cancelAllConversions]);

  /**
   * Single file conversion processor
   */
  const convertSingle = useCallback(async (id: string) => {
    const targetItem = items.find((i) => i.id === id);
    if (!targetItem) return;

    const itemToConvert = { ...targetItem, status: 'converting' as const, progress: 50 };
    
    // Set status to converting first
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return itemToConvert;
        }
        return item;
      })
    );

    try {
      const result = await convertItem(itemToConvert);
      
      const convertedUrl = URL.createObjectURL(result.blob);

      setItems((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            // Revoke older conversion URL if exists to keep footprint small
            if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl);

            return {
              ...item,
              status: 'completed',
              progress: 100,
              convertedBlob: result.blob,
              convertedUrl,
              convertedSize: result.blob.size,
              convertedWidth: result.width,
              convertedHeight: result.height,
              isFallbackUsed: result.isFallbackUsed,
              error: undefined,
            };
          }
          return item;
        })
      );

      // Add to history
      addToHistory(
        itemToConvert.name,
        itemToConvert.originalType.split('/')[1] || '',
        itemToConvert.format.split('/')[1] || '',
        itemToConvert.originalSize,
        result.blob.size
      );
    } catch (err: any) {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            return {
              ...item,
              status: 'failed',
              progress: 0,
              error: err?.message || 'Conversion failed. Output size might be too large.',
            };
          }
          return item;
        })
      );
    }
  }, [items, convertItem, addToHistory]);

  /**
   * Convert all items currently in queue (idle, failed, or even completed to re-process)
   */
  const convertAll = useCallback(async () => {
    const targets = items.filter((item) => item.status !== 'converting');
    for (const item of targets) {
      await convertSingle(item.id);
    }
  }, [items, convertSingle]);

  /**
   * Cancel ongoing conversions cleanly
   */
  const cancelAll = useCallback(() => {
    cancelAllConversions();
    setItems((prev) =>
      prev.map((item) => {
        if (item.status === 'converting') {
          return {
            ...item,
            status: 'idle',
            progress: 0,
            error: 'Conversion cancelled by user.',
          };
        }
        return item;
      })
    );
  }, [cancelAllConversions]);

  /**
   * Apply a uniform format, quality, and rotation value across all elements in the queue
   */
  const applyGlobalSettings = useCallback(() => {
    setItems((prev) =>
      prev.map((item) => {
        // Only override if not already completed/converting, or apply universally
        // Best approach is overrides all parameters to let users batch config!
        const updated = {
          ...item,
          format: globalFormat,
          quality: globalQuality,
          rotate: globalRotate,
          stripExif: globalStripExif,
        };

        // If rotation altered, it's nice to clear converted files to guide user that they need to re-convert
        if (item.rotate !== globalRotate || item.format !== globalFormat || item.quality !== globalQuality || item.stripExif !== globalStripExif) {
          updated.status = 'idle';
          updated.progress = 0;
          if (updated.convertedUrl) {
            URL.revokeObjectURL(updated.convertedUrl);
            updated.convertedUrl = undefined;
            updated.convertedBlob = undefined;
            updated.convertedSize = undefined;
          }
        }
        return updated;
      })
    );
  }, [globalFormat, globalQuality, globalRotate, globalStripExif]);

  // Synchronize global options when changed
  useEffect(() => {
    applyGlobalSettings();
  }, [globalFormat, globalQuality, globalRotate, globalStripExif]);

  const isProcessing = items.some((item) => item.status === 'converting');

  // Overall batch progress metrics
  const batchProgress = items.length === 0
    ? 0
    : Math.round((items.reduce((acc, curr) => acc + curr.progress, 0)) / items.length);

  const completedCount = items.filter((item) => item.status === 'completed').length;

  return {
    items,
    setItems,
    isProcessing,
    batchProgress,
    completedCount,
    queueError,
    history,
    setQueueError,
    addFiles,
    updateItemOption,
    removeItem,
    clearQueue,
    convertSingle,
    convertAll,
    cancelAll,
    globalFormat,
    setGlobalFormat,
    globalQuality,
    setGlobalQuality,
    globalRotate,
    setGlobalRotate,
    globalStripExif,
    setGlobalStripExif,
  };
}
