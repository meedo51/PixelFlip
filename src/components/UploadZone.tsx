/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { UploadCloud, FileImage, ShieldAlert } from 'lucide-react';

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  maxFiles: number;
  currentQueueSize: number;
}

export default function UploadZone({ onFilesSelected, maxFiles, currentQueueSize }: UploadZoneProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files) as File[];
      onFilesSelected(droppedFiles);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files) as File[];
      onFilesSelected(selectedFiles);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const spaceLeft = maxFiles - currentQueueSize;

  return (
    <div
      id="upload-zone-container"
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
      onClick={onButtonClick}
      className={`relative border-2 border-dashed rounded-3xl p-8 md:p-12 text-center transition-all duration-300 cursor-pointer flex flex-col items-center justify-center min-h-[240px] outline-none group overflow-hidden ${
        isDragActive
          ? 'border-blue-500 bg-blue-500/5 ring-4 ring-blue-500/10'
          : 'border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:border-blue-500/50 dark:hover:border-blue-500/50 shadow-sm dark:shadow-none'
      }`}
    >
      <div className="absolute inset-0 bg-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
      
      <input
        id="upload-file-input"
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif,.tiff,.tif"
        onChange={handleChange}
        className="hidden"
      />

      <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 transition-all duration-300 group-hover:scale-110 ${
        isDragActive 
          ? 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400' 
          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
      }`}>
        {isDragActive ? (
          <UploadCloud className="w-8 h-8 animate-bounce" />
        ) : (
          <FileImage className="w-8 h-8 text-zinc-500 dark:text-zinc-400 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors" />
        )}
      </div>

      <h3 className="text-base font-semibold text-zinc-850 dark:text-zinc-105 text-zinc-800 dark:text-zinc-100 mb-1">
        Drop your images here, or <span className="text-blue-600 dark:text-blue-400 font-bold group-hover:underline">browse files</span>
      </h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mt-1 leading-relaxed">
        PNG, JPEG, WebP, AVIF, BMP, or TIFF (Max 50MB)
      </p>

      <div className="mt-4 flex flex-wrap gap-2 justify-center z-10">
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-sans font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-605 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700/50 uppercase tracking-wider">
          Max 10 images at once
        </span>
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-sans font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-500/10 uppercase tracking-wider">
          {spaceLeft > 0 ? `${spaceLeft} slots remaining` : 'Queue full'}
        </span>
      </div>

      {isDragActive && (
        <div className="absolute inset-0 rounded-3xl bg-blue-500/10 backdrop-blur-[1px] pointer-events-none flex items-center justify-center">
          <span className="text-blue-700 dark:text-blue-400 font-bold text-sm bg-white dark:bg-zinc-950 px-5 py-2.5 rounded-xl shadow-lg border border-blue-550/20 border-blue-500/20 uppercase tracking-wider">
            Drop files to convert
          </span>
        </div>
      )}
    </div>
  );
}
