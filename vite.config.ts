import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative URLs work both at the domain root and under /REPOSITORY/ on GitHub Pages.
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('/node_modules/@firebase/auth/') ||
            id.includes('/node_modules/firebase/auth/')
          ) {
            return 'vendor-firebase-auth';
          }
          if (id.includes('/node_modules/re2js/')) {
            return 'vendor-re2js';
          }
          if (
            id.includes('/node_modules/@firebase/firestore/') ||
            id.includes('/node_modules/firebase/firestore/') ||
            id.includes('/node_modules/@firebase/webchannel-wrapper/')
          ) {
            return 'vendor-firebase-firestore';
          }
          if (
            id.includes('/node_modules/@firebase/') ||
            id.includes('/node_modules/firebase/') ||
            id.includes('/node_modules/idb/') ||
            id.includes('/node_modules/tslib/')
          ) {
            return 'vendor-firebase-core';
          }
          return undefined;
        },
      },
    },
  },
});
