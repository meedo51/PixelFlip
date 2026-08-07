/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Play, RotateCcw, XOctagon, Trash2 } from 'lucide-react';
import FormatSelector from './FormatSelector';
import QualitySlider from './QualitySlider';

interface BatchControlsProps {
  globalFormat: string;
  setGlobalFormat: (format: string) => void;
  globalQuality: number;
  setGlobalQuality: (quality: number) => void;
  globalRotate: number;
  setGlobalRotate: (rotate: number) => void;
  globalStripExif: boolean;
  setGlobalStripExif: (strip: boolean) => void;
  onConvertAll: () => void;
  onCancelAll: () => void;
  onClearQueue: () => void;
  isProcessing: boolean;
  batchProgress: number;
  queueSize: number;
  completedCount: number;
}

export default function BatchControls({
  globalFormat,
  setGlobalFormat,
  globalQuality,
  setGlobalQuality,
  globalRotate,
  setGlobalRotate,
  globalStripExif,
  setGlobalStripExif,
  onConvertAll,
  onCancelAll,
  onClearQueue,
  isProcessing,
  batchProgress,
  queueSize,
  completedCount,
}: BatchControlsProps) {
  const isLossless = ['image/png', 'image/bmp', 'image/tiff'].includes(globalFormat);

  if (queueSize === 0) return null;

  return (
    <div id="batch-controls-container" className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col gap-6">
      <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-4">
        <div>
          <h2 className="text-base font-bold text-zinc-800 dark:text-zinc-100 flex items-center gap-2">
            Global Output Config
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Apply settings to all {queueSize} image{queueSize > 1 ? 's' : ''} in the queue
          </p>
        </div>
        
        <button
          onClick={onClearQueue}
          disabled={isProcessing}
          className="text-xs flex items-center gap-1.5 text-rose-500 hover:text-rose-600 disabled:opacity-50 font-bold px-3 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Clear Queue
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Format */}
        <FormatSelector
          id="global-format-selector"
          value={globalFormat}
          onChange={setGlobalFormat}
        />

        {/* Quality */}
        <QualitySlider
          id="global-quality-slider"
          value={globalQuality}
          disabled={isLossless}
          onChange={setGlobalQuality}
        />

        {/* Rotation */}
        <div className="flex flex-col gap-1.5 w-full">
          <label htmlFor="global-rotation-selector" className="text-xs font-semibold text-zinc-750 dark:text-zinc-300">
            Orient All (Rotate)
          </label>
          <select
            id="global-rotation-selector"
            value={globalRotate}
            onChange={(e) => setGlobalRotate(Number(e.target.value))}
            className="w-full h-10 px-3 py-1.5 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 rounded-lg hover:border-blue-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-colors appearance-none"
          >
            <option value={0}>No Rotation (0°)</option>
            <option value={90}>Rotate 90° Clockwise</option>
            <option value={180}>Rotate 180°</option>
            <option value={270}>Rotate 270° Clockwise</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="global-strip-exif"
          checked={globalStripExif}
          onChange={(e) => setGlobalStripExif(e.target.checked)}
          className="w-4 h-4 text-blue-600 bg-zinc-100 border-zinc-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-zinc-800 focus:ring-2 dark:bg-zinc-700 dark:border-zinc-600 cursor-pointer"
        />
        <label htmlFor="global-strip-exif" className="text-sm font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer select-none">
          Strip EXIF metadata (Enhance privacy)
        </label>
      </div>

      {/* Batch Actions & Progress */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2">
        {isProcessing ? (
          <div className="w-full md:flex-1">
            <div className="flex justify-between items-center text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              <span className="flex items-center gap-1.5 animate-pulse text-blue-600 dark:text-blue-400 font-bold">
                <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                Batch converting {completedCount}/{queueSize} completed...
              </span>
              <span className="font-mono">{batchProgress}%</span>
            </div>
            <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300 ease-out animate-pulse"
                style={{ width: `${batchProgress}%` }}
              ></div>
            </div>
          </div>
        ) : (
          <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {completedCount === queueSize ? (
              <span className="text-emerald-500 dark:text-emerald-400 font-bold font-mono">✓ Conversion queue completed</span>
            ) : (
              <span>Ready to batch convert {queueSize - completedCount} pending image{queueSize - completedCount > 1 ? 's' : ''}.</span>
            )}
          </div>
        )}

        <div className="flex gap-2.5 w-full md:w-auto">
          {isProcessing ? (
            <button
              onClick={onCancelAll}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors border border-zinc-250 dark:border-zinc-700"
            >
              <XOctagon className="w-4 h-4 text-rose-500" />
              Cancel All
            </button>
          ) : (
            <button
              onClick={onConvertAll}
              disabled={completedCount === queueSize}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 dark:disabled:text-zinc-600 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-blue-500/10 hover:shadow-blue-500/25 active:scale-95 transition-all text-transform uppercase"
            >
              <Play className="w-4 h-4" />
              CONVERT {queueSize} IMAGES
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
