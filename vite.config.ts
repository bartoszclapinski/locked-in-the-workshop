import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Two pages: /tv/ (Phaser) and /phone/ (pad). The entry points are created by story S-01.
export default defineConfig({
  root: 'src/client',
  publicDir: resolve(__dirname, 'assets'),
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/ws': { target: 'ws://127.0.0.1:3000', ws: true },
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        tv: resolve(__dirname, 'src/client/tv/index.html'),
        phone: resolve(__dirname, 'src/client/phone/index.html'),
      },
    },
  },
});
