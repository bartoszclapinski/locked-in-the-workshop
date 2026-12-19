import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { DEV_CLIENT_PORT } from './src/server/devClientPort.ts';

// Two pages: /tv/ (Phaser) and /phone/ (pad).
export default defineConfig({
  root: 'src/client',
  publicDir: resolve(import.meta.dirname, 'assets'),
  server: {
    host: true,
    port: DEV_CLIENT_PORT,
    // The QR code carries this port, so moving silently to the next free one would break it.
    strictPort: true,
    proxy: {
      '/ws': { target: 'ws://127.0.0.1:3000', ws: true },
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    // Phaser alone is ~1.5 MB; it is served from the laptop over the home Wi-Fi, so the default warning is noise.
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        tv: resolve(import.meta.dirname, 'src/client/tv/index.html'),
        phone: resolve(import.meta.dirname, 'src/client/phone/index.html'),
      },
    },
  },
});
