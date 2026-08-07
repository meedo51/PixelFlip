/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ConversionItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  originalType: string;
  previewUrl: string; // Object URL for original image thumbnail
  
  // Custom options for this specific conversion
  format: string; // mime-type string e.g., "image/png"
  quality: number; // 1-100
  resizeWidth: string; // Bound to inputs (string allows blank/editing)
  resizeHeight: string;
  maintainAspectRatio: boolean;
  rotate: number; // 0, 90, 180, 270
  stripExif: boolean; // Remove metadata

  // Conversion process tracking
  status: 'idle' | 'converting' | 'completed' | 'failed';
  progress: number; // 0-100
  error?: string;

  // Conversion result
  convertedBlob?: Blob;
  convertedUrl?: string; // Object URL of converted image preview
  convertedSize?: number;
  convertedWidth?: number;
  convertedHeight?: number;
  isFallbackUsed?: boolean;
}

export interface HistoryItem {
  id: string;
  name: string;
  fromFormat: string;
  toFormat: string;
  originalSize: number;
  convertedSize: number;
  timestamp: string;
}
