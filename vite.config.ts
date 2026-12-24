import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import ttsHandler from './api/tts';
import translateHandler from './api/translate';
import smsOtpHandler from './api/sms-otp';

function localApiPlugin(): Plugin {
  return {
    name: 'local-api-handlers',
    configureServer(server) {
      server.middlewares.use('/api/tts', (req, res, next) => {
        if (req.method === 'POST' || req.method === 'OPTIONS') {
          void ttsHandler(req, res);
          return;
        }
        next();
      });
      server.middlewares.use('/api/translate', (req, res, next) => {
        if (req.method === 'POST' || req.method === 'OPTIONS') {
          void translateHandler(req, res);
          return;
        }
        next();
      });
      server.middlewares.use('/api/sms-otp', (req, res, next) => {
        if (req.method === 'GET' || req.method === 'POST' || req.method === 'OPTIONS') {
          void smsOtpHandler(req, res);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiPlugin()],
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
