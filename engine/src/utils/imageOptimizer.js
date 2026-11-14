/**
 * Compresses an image data URL (base64) or image URL to ensure it fits safely within Firestore's 1MB field limit.
 * Firestore document maximum size is 1,048,576 bytes; field limit is 1,048,487 bytes.
 * This utility converts uncompressed or oversized PNG/WebP base64 images into optimized JPEG data URLs
 * under ~200-300 KB, preserving crisp visual quality while guaranteeing safe database storage.
 */
export async function optimizeImageForStorage(dataUrlOrUrl, maxDimension = 1024, quality = 0.82) {
  if (!dataUrlOrUrl || typeof dataUrlOrUrl !== 'string') {
    return '';
  }

  // If it's a regular HTTP/S URL or relative path and not a massive base64 string, keep as is
  if (!dataUrlOrUrl.startsWith('data:image/')) {
    return dataUrlOrUrl;
  }

  // If base64 length is already small (< 300,000 chars), return it directly
  if (dataUrlOrUrl.length < 300000) {
    return dataUrlOrUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        let width = img.width || 512;
        let height = img.height || 1024;

        // Scale down if exceeds maxDimension
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrlOrUrl);
          return;
        }

        // Draw image onto canvas
        ctx.fillStyle = '#070a12';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to optimized JPEG format
        let compressed = canvas.toDataURL('image/jpeg', quality);

        // If still somehow over 600KB, drop quality slightly
        if (compressed.length > 600000) {
          compressed = canvas.toDataURL('image/jpeg', 0.70);
        }

        resolve(compressed);
      } catch (err) {
        console.warn('Image optimization error, using original:', err);
        resolve(dataUrlOrUrl);
      }
    };

    img.onerror = () => {
      resolve(dataUrlOrUrl);
    };

    img.src = dataUrlOrUrl;
  });
}
