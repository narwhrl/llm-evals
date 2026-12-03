import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The app imports `three` and the vendored OrbitControls addon; both resolve to
// vendor/three, never to node_modules or a CDN.
const vendorThree = fileURLToPath(new URL('./vendor/three/three.module.js', import.meta.url));

export default defineConfig({
  base: './', // relative asset URLs: the build runs from any static path
  plugins: [react()],
  resolve: {
    alias: [{ find: /^three$/, replacement: vendorThree }],
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
