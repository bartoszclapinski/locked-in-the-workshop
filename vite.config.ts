import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Dwie strony: /tv/ (Phaser) i /phone/ (pad). Punkty wejścia tworzy historyjka S-01.
export default defineConfig({
  root: 'src/client',
  publicDir: resolve(__dirname, 'assets'),
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/ws': { target: 'ws://localhost:3000', ws: true },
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
