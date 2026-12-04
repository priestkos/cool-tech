import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const upstreamRoot = path.resolve(__dirname, 'vendor/upstream');

export default defineConfig({
  root: upstreamRoot,
  publicDir: path.join(upstreamRoot, 'public'),
  base: './',
  define: {
    __APP_GIT_SHA__: JSON.stringify('953c80f'),
    __APP_GIT_SUMMARY__: JSON.stringify(
      '953c80f • cool-tech motion-previs-stage-lab (vendored Motion Previs Studio)'
    ),
    'import.meta.env.VITE_COOL_TECH_LAB': JSON.stringify('true'),
  },
  plugins: [react()],
  css: {
    postcss: path.join(upstreamRoot, 'postcss.config.js'),
  },
  resolve: {
    alias: {
      '@': path.join(upstreamRoot, 'src'),
    },
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  preview: {
    host: '127.0.0.1',
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      input: path.join(upstreamRoot, 'index.html'),
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/') || id.includes('node_modules/@types/three/')) {
            return 'vendor-three';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/mp4-muxer/')) {
            return 'vendor-muxer';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/zustand/')
          ) {
            return 'vendor-react';
          }
        },
      },
    },
  },
  test: {
    root: upstreamRoot,
    globals: true,
    environment: 'node',
    setupFiles: [],
  },
});