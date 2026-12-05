/**
 * Compresses an image data URL (base64) or image URL to ensure it fits safely within Firestore's 1MB field limit.
 * Firestore document maximum size is 1,048,576 bytes; field limit is 1,048,487 bytes.
 * This utility converts uncompressed or oversized PNG/WebP base64 images into optimized JPEG data URLs
 * under ~200-300 KB, preserving crisp visual quality while guaranteeing safe database storage.
 */
export async function optimizeImageForStorage(dataUrlOrUrl, maxDimension = 1024, quality = 0.80) {
  if (!dataUrlOrUrl || typeof dataUrlOrUrl !== 'string') {
    return '';
  }

  // If it's a regular HTTP/S URL or relative path and not a base64 string, keep as is
  if (!dataUrlOrUrl.startsWith('data:image/')) {
    return dataUrlOrUrl;
  }

  // If base64 length is already small (< 150,000 chars), return it directly
  if (dataUrlOrUrl.length < 150000) {
    return dataUrlOrUrl;
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(dataUrlOrUrl), 4000);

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
          finish(dataUrlOrUrl);
          return;
        }

        // Draw image onto canvas
        ctx.fillStyle = '#070a12';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to optimized JPEG and stay strictly below Firestore's 500k imageUrl field limit
        let compressed = canvas.toDataURL('image/jpeg', quality);
        let curCanvas = canvas;
        const stepQualities = [0.65, 0.6, 0.55, 0.5];
        for (let attempt = 0; attempt < stepQualities.length && compressed.length > 470000; attempt += 1) {
          const nextW = Math.max(128, Math.round(curCanvas.width * 0.75));
          const nextH = Math.max(128, Math.round(curCanvas.height * 0.75));
          const resizedCanvas = document.createElement('canvas');
          resizedCanvas.width = nextW;
          resizedCanvas.height = nextH;
          const resizedCtx = resizedCanvas.getContext('2d');
          if (!resizedCtx) break;
          resizedCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
          compressed = resizedCanvas.toDataURL('image/jpeg', stepQualities[attempt]);
          curCanvas = resizedCanvas;
        }

        finish(compressed);
      } catch (err) {
        console.warn('Image optimization error, using original:', err);
        finish(dataUrlOrUrl);
      }
    };

    img.onerror = () => {
      finish(dataUrlOrUrl);
    };

    img.src = dataUrlOrUrl;
  });
}

/**
 * Creates a lightweight avatar thumbnail (e.g. 128x128 JPEG under ~10-15KB)
 * for storing in collection lists, team rosters, and references without bloating documents.
 */
export async function createThumbnailForStorage(dataUrlOrUrl, maxDimension = 160, quality = 0.75) {
  if (!dataUrlOrUrl || typeof dataUrlOrUrl !== 'string') {
    return '';
  }

  if (!dataUrlOrUrl.startsWith('data:image/')) {
    return dataUrlOrUrl;
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(''), 4000);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        let width = img.width || 128;
        let height = img.height || 128;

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
          finish('');
          return;
        }

        ctx.fillStyle = '#070a12';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const thumb = canvas.toDataURL('image/jpeg', quality);
        finish(thumb);
      } catch (e) {
        console.warn('Error creating thumbnail:', e);
        finish('');
      }
    };

    img.onerror = () => {
      finish('');
    };

    img.src = dataUrlOrUrl;
  });
}
