/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import JSZip from 'jszip';

interface ZipFile {
  name: string;
  blob: Blob;
}

/**
 * Packages multiple Blobs into a single ZIP file.
 * We include performance optimizations for browser download.
 */
export async function createZipBlob(files: ZipFile[]): Promise<Blob> {
  const zip = new JSZip();
  
  // Deduplicate file names just in case they are identical
  const nameCounts: Record<string, number> = {};
  
  files.forEach((file) => {
    let finalName = file.name;
    const dotIndex = finalName.lastIndexOf('.');
    const base = dotIndex > -1 ? finalName.slice(0, dotIndex) : finalName;
    const ext = dotIndex > -1 ? finalName.slice(dotIndex) : '';
    
    if (nameCounts[finalName] !== undefined) {
      nameCounts[finalName]++;
      finalName = `${base} (${nameCounts[finalName]})${ext}`;
    } else {
      nameCounts[finalName] = 0;
    }
    
    zip.file(finalName, file.blob);
  });

  return await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: {
      level: 6, // Good balance between speed and size
    },
  });
}
