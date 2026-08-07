/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { useBatchProcessor } from './hooks/useBatchProcessor';
import UploadZone from './components/UploadZone';
import BatchControls from './components/BatchControls';
import ImageCard from './components/ImageCard';
import DownloadSection from './components/DownloadSection';
import { Image, Shield, Sparkles, Moon, Sun, RefreshCw, XCircle } from 'lucide-react';
import { formatBytes } from './utils/formatHelpers';

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    // Check local storage or browser preference
    try {
      const stored = localStorage.getItem('image_converter_theme');
      if (stored) return stored === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  const {
    items,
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
  } = useBatchProcessor();

  // Handle document class sync for dark mode
  useEffect(() => {
    try {
      const doc = document.documentElement;
      if (isDarkMode) {
        doc.classList.add('dark');
        localStorage.setItem('image_converter_theme', 'dark');
      } else {
        doc.classList.remove('dark');
        localStorage.setItem('image_converter_theme', 'light');
      }
    } catch (err) {
      console.warn('LocalStorage themed storage disabled:', err);
    }
  }, [isDarkMode]);

  const handleFilesDropped = (files: File[]) => {
    addFiles(files);
  };

  // Session savings calculated dynamically
  const historicSavings = (history || []).reduce((acc, h) => acc + (h.originalSize - h.convertedSize), 0);
  const activeSavings = (items || [])
    .filter((item) => item.status === 'completed' && item.convertedSize)
    .reduce((acc, item) => acc + (item.originalSize - (item.convertedSize || 0)), 0);
  const totalSavings = historicSavings + activeSavings;

  return (
    <div className={`min-h-screen transition-colors duration-300 pb-16 ${
      isDarkMode 
        ? 'bg-zinc-950 text-zinc-100 selection:bg-blue-500/30 selection:text-blue-200' 
        : 'bg-zinc-50 text-zinc-900 selection:bg-blue-100 selection:text-blue-800'
    }`}>
      {/* Dynamic Bento Header Toolbar */}
      <header className="sticky top-0 z-50 p-4 max-w-6xl mx-auto">
        <div className={`flex flex-col sm:flex-row gap-4 items-center justify-between p-4 rounded-2xl border transition-colors ${
          isDarkMode 
            ? 'bg-zinc-900/50 border-zinc-850/80 backdrop-blur-md' 
            : 'bg-white/80 border-zinc-200 backdrop-blur-md shadow-sm'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-650 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/40 shrink-0">
              <Image className="w-5.5 h-5.5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 leading-none">
                PixelFlip
                <span className="text-[10px] text-zinc-500 font-normal">
                  v1.2 client
                </span>
              </h1>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-1 font-medium">100% Client-Side Image Processor</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold font-sans">Session Savings</span>
              <span className={`text-base font-mono font-bold ${totalSavings > 0 ? 'text-emerald-400' : 'text-zinc-400'}`}>
                {totalSavings > 0 ? `-${formatBytes(totalSavings)}` : '0.00 KB'}
              </span>
            </div>
            <div className="h-8 w-px bg-zinc-200 dark:bg-zinc-805 bg-zinc-800"></div>
            
            <div className="flex items-center gap-3">
              {/* Dark mode toggler button */}
              <button
                onClick={() => setIsDarkMode(!isDarkMode)}
                id="theme-toggler-btn"
                className="p-2 rounded-xl text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-250 dark:hover:bg-zinc-800 border border-transparent dark:border-zinc-800/60 transition-colors"
                title={isDarkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              >
                {isDarkMode ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-zinc-600" />}
              </button>
              
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-850 dark:bg-zinc-900 px-3 py-1.5 rounded-lg border border-transparent dark:border-zinc-800">
                <Shield className="w-3.5 h-3.5 text-blue-500" /> Locality Safe
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container Sandbox */}
      <main className="max-w-5xl mx-auto px-4 pt-4 md:pt-6 flex flex-col gap-8">
        
        {/* Banner Title Introduction Description */}
        <section className="text-center md:max-w-xl md:mx-auto">
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight">
            Process Images Privately & <span className="text-gradient bg-gradient-to-r from-blue-500 to-emerald-400 bg-clip-text text-transparent">Instantly</span>
          </h2>
          <p className="text-xs md:text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
            Convert, scale, rotate, and compress files directly inside your sandbox environment. 
            Zero loads, zero servers. Maximum speed and security.
          </p>
        </section>

        {/* Dynamic Alerts Queue banner */}
        {queueError && (
          <div id="queue-error-banner" className="mx-auto w-full bg-rose-50 border border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/60 p-4 rounded-xl flex items-start justify-between gap-3 shadow-sm max-w-3xl">
            <div className="flex gap-2">
              <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-rose-800 dark:text-rose-400">Queue Advisory notice</h4>
                <p className="text-2xs text-rose-600 dark:text-rose-500 mt-0.5 font-medium leading-normal">{queueError}</p>
              </div>
            </div>
            <button
              onClick={() => setQueueError(null)}
              className="text-rose-400 hover:text-rose-600 text-xs font-bold leading-normal p-1 hover:bg-rose-100 dark:hover:bg-rose-950/30 rounded"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Dynamic Content Core Grid */}
        <section className="flex flex-col gap-8">
          
          {items.length === 0 ? (
            /* EMPTY STATE: Show Uploadzone container + informative product card badges */
            <div className="flex flex-col gap-10">
              <UploadZone
                currentQueueSize={items.length}
                maxFiles={10}
                onFilesSelected={handleFilesDropped}
              />
              
              {/* Product Badges Grid */}
              <div id="product-features-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl transition-all hover:border-blue-500/30 group">
                  <span className="flex items-center gap-1.5 font-bold text-xs text-zinc-800 dark:text-zinc-100 mb-2">
                    <Shield className="w-4 h-4 text-blue-500" />
                    100% Confidential
                  </span>
                  <p className="text-2xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-semibold">
                    Uncompromised data handling rules. Standard converters process binary images completely local inside memory. Data is never shared or exported.
                  </p>
                </div>
                <div className="p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl transition-all hover:border-blue-500/30 group">
                  <span className="flex items-center gap-1.5 font-bold text-xs text-zinc-800 dark:text-zinc-100 mb-2">
                    <Sparkles className="w-4 h-4 text-blue-500" />
                    Web Workers Performance
                  </span>
                  <p className="text-2xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-semibold">
                    Offloaded background threads handle parallel tasks without lag. Resizing, rotating, and format packaging don't lock your active browsers.
                  </p>
                </div>
                <div className="p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl transition-all hover:border-blue-500/30 group md:col-span-2 lg:col-span-1">
                  <span className="flex items-center gap-1.5 font-bold text-xs text-zinc-800 dark:text-zinc-100 mb-2">
                    <RefreshCw className="w-4 h-4 text-blue-500" />
                    Ultra Compression Formats
                  </span>
                  <p className="text-2xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-semibold">
                    Convert standard files to optimized packages including AVIF, WebP, BMP, and TIFF. Dial lossy details with responsive quality percentages.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ACTIVE QUEUE STATE: Show Batch settings controls and items card container */
            <div className="flex flex-col gap-6">
              {/* Active list details */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                  Queue List: <span className="text-zinc-850 dark:text-zinc-200 font-mono bg-zinc-100 dark:bg-zinc-900 px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-800">{items.length} images</span>
                </span>
              </div>

              {/* Batch setting controls bar */}
              <BatchControls
                globalFormat={globalFormat}
                setGlobalFormat={setGlobalFormat}
                globalQuality={globalQuality}
                setGlobalQuality={setGlobalQuality}
                globalRotate={globalRotate}
                setGlobalRotate={setGlobalRotate}
                globalStripExif={globalStripExif}
                setGlobalStripExif={setGlobalStripExif}
                onConvertAll={convertAll}
                onCancelAll={cancelAll}
                onClearQueue={clearQueue}
                isProcessing={isProcessing}
                batchProgress={batchProgress}
                queueSize={items.length}
                completedCount={completedCount}
              />

              {/* Sliced item cards container */}
              <div className="flex flex-col gap-5">
                {items.map((item) => (
                  <ImageCard
                    key={item.id}
                    item={item}
                    updateOption={updateItemOption}
                    onRemove={removeItem}
                    onConvert={convertSingle}
                    isProcessing={isProcessing}
                  />
                ))}
              </div>

              {/* Extra helper to trigger addition of files when queue has items */}
              <div className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/10 rounded-2xl p-4 flex items-center justify-center">
                <UploadZone
                  currentQueueSize={items.length}
                  maxFiles={10}
                  onFilesSelected={handleFilesDropped}
                />
              </div>
            </div>
          )}

          {/* Download totals ZIP compressor and Session History list */}
          <DownloadSection
            items={items}
            history={history}
            completedCount={completedCount}
          />

        </section>
      </main>

      {/* Footer Status Bar style matching PixShift */}
      <footer className="max-w-5xl mx-auto px-4 mt-20 text-xs text-zinc-500 select-none leading-relaxed">
        <div className="h-px bg-zinc-205 dark:bg-zinc-900 bg-zinc-200 mb-6 w-full"></div>
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div> WebAssembly Active</span>
            <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div> 100% Client-Side Engine</span>
          </div>
          <div className="flex gap-6 uppercase tracking-wider font-semibold text-[10px]">
            <span className="text-zinc-400 dark:text-zinc-600">PixelFlip app v1.2</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
