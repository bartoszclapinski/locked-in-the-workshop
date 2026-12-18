import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Two pages: /tv/ (Phaser) and /phone/ (pad).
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
    // Phaser alone is ~1.5 MB; it is served from the laptop over the home Wi-Fi, so the default warning is noise.
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        tv: resolve(__dirname, 'src/client/tv/index.html'),
        phone: resolve(__dirname, 'src/client/phone/index.html'),
      },
    },
  },
});
