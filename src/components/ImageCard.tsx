/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ConversionItem } from '../types';
import { formatBytes, OUTPUT_FORMATS } from '../utils/formatHelpers';
import { 
  Play, 
  Trash2, 
  Download, 
  RotateCw, 
  CheckCircle, 
  Loader2, 
  AlertCircle, 
  Clipboard, 
  ClipboardCheck, 
  Eye, 
  Lock, 
  Unlock 
} from 'lucide-react';

interface ImageCardProps {
  key?: string;
  item: ConversionItem;
  updateOption: (id: string, options: Partial<ConversionItem>) => void;
  onRemove: (id: string) => void;
  onConvert: (id: string) => void;
  isProcessing: boolean;
}

/**
 * Transtypes and copies image blobs to standard clipboard (transfers other formats to PNG first to avoid browser throw exceptions)
 */
async function copyToClipboard(blob: Blob): Promise<boolean> {
  try {
    if (blob.type === 'image/png') {
      const item = new ClipboardItem({ 'image/png': blob });
      await navigator.clipboard.write([item]);
      return true;
    }
    
    // Transcode on canvas and copy as image/png for non-supported targets
    return new Promise<boolean>((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            canvas.toBlob(async (pngBlob) => {
              if (pngBlob) {
                try {
                  const item = new ClipboardItem({ 'image/png': pngBlob });
                  await navigator.clipboard.write([item]);
                  resolve(true);
                } catch {
                  resolve(false);
                }
              } else {
                resolve(false);
              }
            }, 'image/png');
          } else {
            resolve(false);
          }
        } catch {
          resolve(false);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(false);
      };
      img.src = url;
    });
  } catch (err) {
    console.error('Failed to copy image to clipboard:', err);
    return false;
  }
}

export default function ImageCard({
  item,
  updateOption,
  onRemove,
  onConvert,
  isProcessing,
}: ImageCardProps) {
  const [copied, setCopied] = useState(false);
  const [compareSliderVal, setCompareSliderVal] = useState(50);
  const [showCompareOverlay, setShowCompareOverlay] = useState(false);

  const isLossy = ['image/jpeg', 'image/webp', 'image/avif'].includes(item.format);

  const handleCopy = async () => {
    if (!item.convertedBlob) return;
    const success = await copyToClipboard(item.convertedBlob);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!item.convertedBlob || !item.convertedUrl) return;
    const link = document.createElement('a');
    link.href = item.convertedUrl;
    
    // Figure out download filename
    const baseName = item.name.substring(0, item.name.lastIndexOf('.')) || item.name;
    const targetConfig = OUTPUT_FORMATS.find((f) => f.value === item.format);
    const ext = targetConfig ? targetConfig.label.match(/\(([^)]+)\)/)?.[1] || '.png' : '.png';
    link.download = `${baseName}${ext}`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const cycleRotation = () => {
    const nextRotate = (item.rotate + 90) % 360;
    updateOption(item.id, { rotate: nextRotate });
  };

  // Compare file size metrics
  let sizeDiffPercent = 0;
  let isSmaller = true;
  if (item.convertedSize && item.originalSize) {
    sizeDiffPercent = Math.abs(((item.convertedSize - item.originalSize) / item.originalSize) * 100);
    isSmaller = item.convertedSize <= item.originalSize;
  }

  return (
    <div id={`image-card-${item.id}`} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm hover:shadow-md hover:border-blue-550/35 dark:hover:border-blue-500/30 transition-all flex flex-col gap-5">
      {/* File Header Details */}
      <div className="flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Thumbnail preview */}
          <div className="w-10 h-10 shrink-0 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
            <img
              src={item.status === 'completed' && item.convertedUrl ? item.convertedUrl : item.previewUrl}
              alt="Thumbnail"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-100 truncate" title={item.name}>
              {item.name}
            </h4>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-2xs font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
              <span>{formatBytes(item.originalSize)}</span>
              {item.originalWidth > 0 && (
                <>
                  <span className="w-1 h-1 rounded-full bg-zinc-350 dark:bg-zinc-700 bg-zinc-300"></span>
                  <span>{item.originalWidth} × {item.originalHeight} px</span>
                </>
              )}
              <span className="w-1 h-1 rounded-full bg-zinc-350 dark:bg-zinc-700 bg-zinc-300"></span>
              <span className="uppercase text-zinc-400 font-semibold">{item.originalType.split('/')[1] || 'UNKNOWN'}</span>
            </div>
          </div>
        </div>
        
        <button
          onClick={() => onRemove(item.id)}
          disabled={item.status === 'converting'}
          className="text-zinc-400 hover:text-rose-500 disabled:opacity-40 p-1.5 hover:bg-zinc-50 dark:hover:bg-rose-950/20 rounded-lg transition-colors"
          title="Remove from queue"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Core Section Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* LEFT COLUMN: Visual Preview Sandbox container */}
        <div className="flex flex-col gap-3">
          <div className="relative aspect-video w-full rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850/80 overflow-hidden group flex items-center justify-center min-h-[160px]">
            {showCompareOverlay && item.status === 'completed' && item.convertedUrl ? (
              /* INTERACTIVE RANGE COMPARISON SLIDER OVERLAY */
              <div className="relative w-full h-full select-none overflow-hidden">
                {/* Converted preview (bottom) */}
                <img
                  src={item.convertedUrl}
                  alt="Converted screen"
                  id={`converted-preview-compare-${item.id}`}
                  className="w-full h-full object-contain pointer-events-none select-none"
                  referrerPolicy="no-referrer"
                />
                
                {/* Original preview (top clip revealed via slider) */}
                <div 
                  className="absolute inset-0 select-none pointer-events-none overflow-hidden" 
                  style={{ width: `${compareSliderVal}%` }}
                >
                  <img
                    src={item.previewUrl}
                    alt="Original screen"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none max-w-none"
                    style={{ width: '100%' }}
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* Vertical slider line overlay */}
                <div 
                  className="absolute top-0 bottom-0 w-0.5 bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)] z-20 pointer-events-none"
                  style={{ left: `${compareSliderVal}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border border-blue-500 shadow-md flex items-center justify-center text-[10px] font-bold text-blue-600 scale-90">
                    ↔
                  </div>
                </div>

                {/* Range transparent controller directly overlayed */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={compareSliderVal}
                  onChange={(e) => setCompareSliderVal(Number(e.target.value))}
                  id={`compare-slider-input-${item.id}`}
                  className="absolute inset-0 cursor-ew-resize opacity-0 z-30 w-full h-full bg-transparent"
                />

                <div className="absolute bottom-2 left-2 bg-zinc-900/80 border border-zinc-800 text-zinc-100 text-3xs font-semibold px-2 py-0.5 rounded-md z-42">
                  ← Org ({compareSliderVal}%)
                </div>
                <div className="absolute bottom-2 right-2 bg-blue-950/80 border border-blue-900/60 text-blue-100 text-3xs font-semibold px-2 py-0.5 rounded-md z-42">
                  ({100 - compareSliderVal}%) New →
                </div>
              </div>
            ) : (
              /* Standard Preview Window with hover zoom helper */
              <div className="relative w-full h-full flex items-center justify-center">
                <img
                  src={item.status === 'completed' && item.convertedUrl ? item.convertedUrl : item.previewUrl}
                  alt="Preview file"
                  id={`image-preview-thumbnail-${item.id}`}
                  className="max-h-full max-w-full object-contain hover:scale-105 transition-transform duration-300 animate-fade-in"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                />

                {item.status === 'completed' && (
                  <span className="absolute top-2 left-2 bg-emerald-555 bg-emerald-500 border border-emerald-400 text-white text-3xs font-bold px-2.5 py-1 rounded-lg shadow-sm flex items-center gap-1 uppercase tracking-wider">
                    ✓ Completed
                  </span>
                )}
                {item.status === 'failed' && (
                  <span className="absolute top-2 left-2 bg-rose-500 border border-rose-400 text-white text-3xs font-bold px-2.5 py-0.5 rounded-lg shadow-sm flex items-center gap-1">
                    ✕ Failed
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Toggle compare buttons */}
          {item.status === 'completed' && (
            <div className="flex justify-center">
              <button
                onClick={() => setShowCompareOverlay(!showCompareOverlay)}
                className={`text-2xs font-bold px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showCompareOverlay
                    ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 text-blue-600 dark:text-blue-400'
                    : 'bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {showCompareOverlay ? 'Close Split View' : 'Compare Split Overlay'}
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Configuration Custom Controls panel */}
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3.5">
            {/* Format selection */}
            <div>
              <label htmlFor={`format-sel-${item.id}`} className="block text-2xs font-bold text-zinc-505 dark:text-zinc-400 mb-1 uppercase tracking-wide">
                Target Format
              </label>
              <select
                id={`format-sel-${item.id}`}
                value={item.format}
                disabled={item.status === 'converting'}
                onChange={(e) => updateOption(item.id, { format: e.target.value })}
                className="w-full text-xs bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 dark:bg-zinc-950 dark:hover:bg-zinc-900 dark:border-zinc-800/80 rounded-xl h-9 px-2 text-zinc-800 dark:text-zinc-100 outline-none transition-colors appearance-none"
              >
                {OUTPUT_FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label.split(' ')[0]}
                  </option>
                ))}
              </select>
            </div>

            {/* Rotation toggle */}
            <div>
              <span className="block text-2xs font-bold text-zinc-550 dark:text-zinc-400 mb-1 uppercase tracking-wide">
                Orientation
              </span>
              <button
                type="button"
                id={`rotate-btn-${item.id}`}
                disabled={item.status === 'converting'}
                onClick={cycleRotation}
                className="w-full text-xs flex items-center justify-between border border-zinc-250 dark:border-zinc-800 px-3 h-9 rounded-xl hover:border-blue-500 text-zinc-700 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 transition-colors"
              >
                <span className="font-mono font-bold text-blue-500 dark:text-blue-400">{item.rotate}°</span>
                <RotateCw className="w-3.5 h-3.5 text-blue-500" />
              </button>
            </div>
          </div>

          {/* Sizing options: Aspect Lock with Width/Height input tags */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-2xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                Resize Options
              </label>
              <button
                type="button"
                id={`aspect-lock-btn-${item.id}`}
                disabled={item.status === 'converting'}
                onClick={() => updateOption(item.id, { maintainAspectRatio: !item.maintainAspectRatio })}
                className={`text-3xs font-semibold flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
                  item.maintainAspectRatio
                    ? 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-950/40 border border-blue-500/10'
                    : 'text-zinc-400 bg-zinc-100 dark:bg-zinc-800'
                }`}
                title={item.maintainAspectRatio ? "Aspect Ratio Locked" : "Aspect Ratio Unlocked"}
              >
                {item.maintainAspectRatio ? (
                  <>
                    <Lock className="w-2.5 h-2.5" />
                    Locked Ratio
                  </>
                ) : (
                  <>
                    <Unlock className="w-2.5 h-2.5" />
                    Custom Ratio
                  </>
                )}
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-3.5 items-center">
              <div>
                <div className="relative">
                  <input
                    type="number"
                    disabled={item.status === 'converting'}
                    placeholder="Auto Width"
                    value={item.resizeWidth}
                    id={`resize-w-input-${item.id}`}
                    onChange={(e) => updateOption(item.id, { resizeWidth: e.target.value })}
                    className="w-full text-xs bg-zinc-50 border border-zinc-200 dark:bg-zinc-950 dark:border-zinc-800 rounded-xl h-9 pl-3 pr-6 text-zinc-800 dark:text-zinc-100 outline-none hover:border-zinc-300 dark:hover:border-zinc-700 focus:border-blue-500 transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <span className="absolute right-3 top-2.5 text-3xs text-zinc-400 font-medium font-mono">px</span>
                </div>
              </div>
              <div>
                <div className="relative">
                  <input
                    type="number"
                    disabled={item.status === 'converting'}
                    placeholder="Auto Height"
                    value={item.resizeHeight}
                    id={`resize-h-input-${item.id}`}
                    onChange={(e) => updateOption(item.id, { resizeHeight: e.target.value })}
                    className="w-full text-xs bg-zinc-50 border border-zinc-200 dark:bg-zinc-950 dark:border-zinc-800 rounded-xl h-9 pl-3 pr-6 text-zinc-800 dark:text-zinc-100 outline-none hover:border-zinc-300 dark:hover:border-zinc-700 focus:border-blue-500 transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <span className="absolute right-3 top-2.5 text-3xs text-zinc-400 font-medium font-mono">px</span>
                </div>
              </div>
            </div>
          </div>

          {/* Format Compression quality slide under overload */}
          {isLossy && (
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-2xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                  Override Quality
                </span>
                <span className="text-2xs font-semibold text-blue-550 dark:text-blue-400 font-mono">
                  {item.quality}%
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                value={item.quality}
                id={`override-q-slider-${item.id}`}
                disabled={item.status === 'converting'}
                onChange={(e) => updateOption(item.id, { quality: Number(e.target.value) })}
                className="w-full h-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 cursor-pointer accent-blue-500 focus:outline-none"
              />
            </div>
          )}

          {/* Action trigger footer section */}
          <div className="flex items-center justify-between border-t border-zinc-100 dark:border-zinc-800 pt-3 mt-1.5 gap-2.5">
            <div className="flex-1 min-w-0">
              {item.status === 'converting' && (
                <div className="text-2xs flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 font-medium select-none">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                  Processing...
                </div>
              )}
              {item.status === 'completed' && item.convertedSize && (
                <div className="text-2xs font-medium flex flex-col">
                  <span className="text-zinc-700 dark:text-zinc-300 font-semibold font-mono">
                    {formatBytes(item.convertedSize)}
                  </span>
                  <span className={`text-[10px] font-bold ${isSmaller ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500'}`}>
                    {isSmaller ? '↓ ' : '↑ '}{sizeDiffPercent.toFixed(1)}% {isSmaller ? 'saved' : 'larger'}
                  </span>
                </div>
              )}
              {item.status === 'failed' && item.error && (
                <div className="text-2xs flex items-center gap-1 text-rose-500 dark:text-rose-400 font-bold max-w-full truncate" title={item.error}>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {item.error}
                </div>
              )}
              {item.status === 'idle' && (
                <div className="text-2xs text-zinc-400 dark:text-zinc-500 font-semibold italic">
                  In Queue
                </div>
              )}
            </div>

            <div className="flex gap-2">
              {item.status === 'completed' && item.convertedBlob && (
                <>
                  <button
                    onClick={handleCopy}
                    id={`copy-clipboard-btn-${item.id}`}
                    className={`p-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      copied
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-600 dark:bg-emerald-950/20'
                        : 'bg-white border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 text-zinc-650 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                    title="Copy Image to clipboard"
                  >
                    {copied ? <ClipboardCheck className="w-4 h-4" /> : <Clipboard className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={handleDownload}
                    id={`single-download-btn-${item.id}`}
                    className="p-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-750 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-500/10 transition-colors cursor-pointer"
                    title="Download individual file"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </>
              )}

              {item.status !== 'completed' && (
                <button
                  onClick={() => onConvert(item.id)}
                  id={`single-convert-btn-${item.id}`}
                  disabled={isProcessing || item.status === 'failed'}
                  className="px-4 py-2 rounded-xl text-xs bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-100 disabled:text-zinc-450 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-500/10 hover:shadow-blue-500/25 select-none"
                >
                  <Play className="w-3.5 h-3.5" />
                  Convert
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
