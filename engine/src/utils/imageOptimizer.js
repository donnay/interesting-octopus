/**
 * Encodes a canvas to WebP when supported by the browser, falling back to JPEG
 * (composited over the dark theme background so transparent PNGs don't turn black).
 */
function encodeCanvasWebPOrJpeg(canvas, quality) {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp && webp.startsWith('data:image/webp')) {
    return webp;
  }
  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = canvas.width;
  fallbackCanvas.height = canvas.height;
  const fallbackCtx = fallbackCanvas.getContext('2d');
  if (fallbackCtx) {
    fallbackCtx.fillStyle = '#070a12';
    fallbackCtx.fillRect(0, 0, canvas.width, canvas.height);
    fallbackCtx.drawImage(canvas, 0, 0);
    return fallbackCanvas.toDataURL('image/jpeg', quality);
  }
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Resizes and compresses an image data URL (base64) to WebP (with JPEG fallback)
 * for fast Cloud Storage delivery and safe Firestore inline fallback (< 500 KB).
 */
export async function optimizeImageForStorage(
  dataUrlOrUrl,
  maxDimension = 1024,
  quality = 0.84,
  { forceConvert = false } = {}
) {
  if (!dataUrlOrUrl || typeof dataUrlOrUrl !== 'string') {
    return '';
  }

  // If it's a regular HTTP/S URL or relative path and not a base64 string, keep as is
  if (!dataUrlOrUrl.startsWith('data:image/')) {
    return dataUrlOrUrl;
  }

  // Only skip re-encoding if it is already a compact WebP data URL and conversion isn't forced
  if (!forceConvert && dataUrlOrUrl.startsWith('data:image/webp') && dataUrlOrUrl.length < 150000) {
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

        ctx.drawImage(img, 0, 0, width, height);

        // Convert to optimized WebP (JPEG fallback) and stay strictly below Firestore's 500k field limit
        let compressed = encodeCanvasWebPOrJpeg(canvas, quality);
        let curCanvas = canvas;
        const stepQualities = [0.72, 0.65, 0.58, 0.5];
        for (let attempt = 0; attempt < stepQualities.length && compressed.length > 470000; attempt += 1) {
          const nextW = Math.max(128, Math.round(curCanvas.width * 0.75));
          const nextH = Math.max(128, Math.round(curCanvas.height * 0.75));
          const resizedCanvas = document.createElement('canvas');
          resizedCanvas.width = nextW;
          resizedCanvas.height = nextH;
          const resizedCtx = resizedCanvas.getContext('2d');
          if (!resizedCtx) break;
          resizedCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
          compressed = encodeCanvasWebPOrJpeg(resizedCanvas, stepQualities[attempt]);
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
 * Creates a lightweight avatar thumbnail (e.g. 160x160 WebP under ~8-12KB)
 * for storing in collection lists, team rosters, and references without bloating documents.
 */
export async function createThumbnailForStorage(dataUrlOrUrl, maxDimension = 160, quality = 0.78) {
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

        ctx.drawImage(img, 0, 0, width, height);

        const thumb = encodeCanvasWebPOrJpeg(canvas, quality);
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
