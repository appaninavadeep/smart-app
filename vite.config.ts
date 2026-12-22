import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import ttsHandler from './api/tts';

function localApiTtsPlugin(): Plugin {
  return {
    name: 'local-api-tts',
    configureServer(server) {
      server.middlewares.use('/api/tts', (req, res, next) => {
        if (req.method === 'POST') {
          void ttsHandler(req, res);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiTtsPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'charts-vendor': ['recharts'],
          'pdf-vendor': ['jspdf'],
          'motion-vendor': ['framer-motion'],
          'supabase-vendor': ['@supabase/supabase-js'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    headers: {
      'Cache-Control': 'no-store',
    },
    hmr: {
      overlay: true,
    },
  },
});
