/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ConversionItem, HistoryItem } from '../types';
import { formatBytes, OUTPUT_FORMATS } from '../utils/formatHelpers';
import { createZipBlob } from '../utils/zipUtils';
import { Download, History, Archive, Loader2, Info } from 'lucide-react';

interface DownloadSectionProps {
  items: ConversionItem[];
  history: HistoryItem[];
  completedCount: number;
}

export default function DownloadSection({ items, history, completedCount }: DownloadSectionProps) {
  const [zipping, setZipping] = useState(false);
  const queueSize = items.length;

  // Find successfully completed conversions
  const completedItems = items.filter((item) => item.status === 'completed' && item.convertedBlob);

  const handleDownloadAllZip = async () => {
    if (completedItems.length === 0) return;
    setZipping(true);

    try {
      const filesToZip = completedItems.map((item) => {
        const baseName = item.name.substring(0, item.name.lastIndexOf('.')) || item.name;
        const targetConfig = OUTPUT_FORMATS.find((f) => f.value === item.format);
        const ext = targetConfig ? targetConfig.label.match(/\(([^)]+)\)/)?.[1] || '.png' : '.png';
        return {
          name: `${baseName}${ext}`,
          blob: item.convertedBlob!,
        };
      });

      const zipBlob = await createZipBlob(filesToZip);
      const url = URL.createObjectURL(zipBlob);

      const link = document.createElement('a');
      link.href = url;
      link.download = `converted_images_${Date.now()}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to generate ZIP archive:', err);
    } finally {
      setZipping(false);
    }
  };

  // Compile totals
  const totalOriginalSize = completedItems.reduce((acc, curr) => acc + curr.originalSize, 0);
  const totalConvertedSize = completedItems.reduce((acc, curr) => acc + (curr.convertedSize || 0), 0);

  let totalDiffPercent = 0;
  let totalIsSmaller = true;
  if (totalOriginalSize > 0) {
    totalDiffPercent = Math.abs(((totalConvertedSize - totalOriginalSize) / totalOriginalSize) * 100);
    totalIsSmaller = totalConvertedSize <= totalOriginalSize;
  }

  if (queueSize === 0 && history.length === 0) return null;

  return (
    <div id="download-section-container" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Downloader Section */}
      {queueSize > 0 && (
        <div className="lg:col-span-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between h-auto hover:border-zinc-300 dark:hover:border-zinc-700/60 transition-all">
          <div>
            <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-100 flex items-center gap-2 mb-3">
              <Archive className="w-5 h-5 text-blue-500" />
              Batch Download Config
            </h3>
            
            <div className="space-y-4 mb-6">
              <div className="flex justify-between items-center text-xs pb-2 border-b border-zinc-100 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400">
                <span>Completed Units</span>
                <span className="font-bold text-zinc-855 dark:text-zinc-200 font-mono">
                  {completedCount} / {queueSize}
                </span>
              </div>

              {completedCount > 0 && (
                <>
                  <div className="flex justify-between items-center text-xs pb-2 border-b border-zinc-100 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400">
                    <span>Original Collective Size</span>
                    <span className="font-mono text-zinc-650 dark:text-zinc-300">
                      {formatBytes(totalOriginalSize)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs pb-2 border-b border-zinc-100 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400">
                    <span>Converted Collective Size</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatBytes(totalConvertedSize)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs text-zinc-500 dark:text-zinc-400">
                    <span>Total Compression</span>
                    <span className={`font-bold font-mono text-xs px-2.5 py-1 rounded-lg border ${
                      totalIsSmaller 
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-500/10' 
                        : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 border-amber-500/10'
                    }`}>
                      {totalIsSmaller ? 'Saved' : 'Added'} {totalDiffPercent.toFixed(1)}%
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            onClick={handleDownloadAllZip}
            disabled={completedItems.length === 0 || zipping}
            id="download-zip-btn"
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-100 disabled:text-zinc-400 disabled:cursor-not-allowed dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 shadow-md shadow-blue-500/10 hover:shadow-blue-500/20 active:scale-98 transition-all uppercase tracking-wide cursor-pointer"
          >
            {zipping ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Packaging ZIP file...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                PACK COMPLETED ({completedCount}) ZIP
              </>
            )}
          </button>
        </div>
      )}

      {/* Conversion History List */}
      <div className={`col-span-1 lg:col-span-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700/60 transition-all ${
        queueSize === 0 ? 'lg:col-span-3' : ''
      }`}>
        <div>
          <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-100 flex items-center gap-2 mb-3">
            <History className="w-5 h-5 text-blue-500" />
            Conversion History Log
          </h3>
          
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-zinc-205 dark:border-zinc-800 rounded-2xl text-center">
              <Info className="w-6 h-6 text-zinc-300 dark:text-zinc-700 mb-2" />
              <p className="text-xs font-semibold text-zinc-400 mb-0.5">No historic records found</p>
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                Processed files from your active session will appear here. No data persists on servers.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-150 dark:border-zinc-800 text-zinc-400 uppercase tracking-wider text-[10px] font-bold">
                    <th className="py-2.5 px-3">Filename</th>
                    <th className="py-2.5 px-3">From → To</th>
                    <th className="py-2.5 px-3">Org → New Size</th>
                    <th className="py-2.5 px-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100/50 dark:divide-zinc-800/40">
                  {history.map((h) => {
                    const diff = h.originalSize ? ((h.convertedSize - h.originalSize) / h.originalSize) * 100 : 0;
                    const isSml = h.convertedSize <= h.originalSize;
                    
                    return (
                      <tr key={h.id} className="text-xs text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50/50 dark:hover:bg-zinc-950/20 rounded">
                        <td className="py-2.5 px-3 font-semibold text-zinc-800 dark:text-zinc-200 truncate max-w-[140px]" title={h.name}>
                          {h.name}
                        </td>
                        <td className="py-2.5 px-3 font-medium uppercase font-mono">
                          {h.fromFormat} <span className="text-zinc-400">→</span> <span className="text-blue-500 dark:text-blue-400 font-bold">{h.toFormat}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <div className="flex flex-col">
                            <span className="text-2xs text-zinc-400">{formatBytes(h.originalSize)}</span>
                            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {formatBytes(h.convertedSize)}
                              <span className={`text-[10px] ml-1.5 font-bold ${isSml ? 'text-emerald-500' : 'text-amber-500'}`}>
                                ({isSml ? '↓' : '↑'}{Math.abs(diff).toFixed(0)}%)
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-zinc-400 text-2xs font-semibold">
                          {h.timestamp}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        
        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-4 leading-relaxed max-w-lg">
          Records are stored client-side in LocalStorage. Standard clear browser caches operations will reset this queue.
        </p>
      </div>
    </div>
  );
}
