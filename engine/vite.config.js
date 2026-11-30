import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sharedImagesDir = path.resolve(__dirname, '../src/assets/images');

const MIME_TYPES = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

function serveSharedImages() {
  return {
    name: 'serve-shared-images',
    configureServer(server) {
      server.middlewares.use('/images', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
        const fullPath = path.join(sharedImagesDir, rel);
        if (!fullPath.startsWith(sharedImagesDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
          return next();
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        fs.createReadStream(fullPath).pipe(res);
      });
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: '/machina/',
  plugins: [react(), serveSharedImages()],
  resolve: {
    alias: {
      '@genesis-rules': path.resolve(__dirname, '../shared/genesis-rules')
    }
  },
  server: {
    fs: {
      allow: ['..']
    }
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'firebase-app': ['firebase/app', 'firebase/auth', 'firebase/app-check'],
          'firebase-firestore': ['firebase/firestore'],
          'genai-vendor': ['@google/genai'],
          'icons-vendor': ['lucide-react'],
          'shopping-catalog': ['./src/data/shoppingCatalog.js']
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: true
  }
})
