import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MONACO_VS_SRC = path.resolve(__dirname, 'node_modules/monaco-editor/min/vs');

const MIME_TYPES = {
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.map': 'application/json; charset=utf-8',
};

function serveLocalMonacoPlugin() {
  return {
    name: 'serve-local-monaco',
    configureServer(server) {
      server.middlewares.use('/monaco/vs', (req, res, next) => {
        const cleanUrl = (req.url || '/').split('?')[0];
        const safeRel = path.normalize(cleanUrl).replace(/^(\.\.[/\\])+/, '');
        const filePath = path.join(MONACO_VS_SRC, safeRel);
        if (!filePath.startsWith(MONACO_VS_SRC) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          return next();
        }
        const ext = path.extname(filePath).toLowerCase();
        res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      const dest = path.resolve(__dirname, 'dist/monaco/vs');
      if (fs.existsSync(MONACO_VS_SRC)) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.cpSync(MONACO_VS_SRC, dest, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), serveLocalMonacoPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          motion: ['framer-motion'],
        },
      },
    },
  },
});
