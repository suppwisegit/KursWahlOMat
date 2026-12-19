import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/KursWahlOMat/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Emmy-Kurswahl-O-Mat',
        short_name: 'KurswahlOMat',
        description: 'Kurswahl-Helfer für die Qualifikationsphase am Emmy-Noether-Gymnasium – prüft gegen die Emmy-Tabelle, ohne KI und ohne Schlüssel.',
        lang: 'de',
        display: 'standalone',
        start_url: '/KursWahlOMat/',
        scope: '/KursWahlOMat/',
        background_color: '#f1f5f9',
        theme_color: '#1d4ed8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['**/pdf-lib-*.js', '**/fillUebersichtsplan-*.js', 'templates/**'],
        runtimeCaching: [
          {
            urlPattern: /templates\/uebersichtsplan\.pdf$/,
            handler: 'CacheFirst',
            options: { cacheName: 'uebersichtsplan-vorlage', expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
          {
            urlPattern: /\/pdf-lib-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pdf-lib-chunk', expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
          {
            urlPattern: /\/fillUebersichtsplan-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pdf-export-chunk', expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: { 'pdf-lib': ['pdf-lib'] },
      },
    },
  },
  server: {
    port: 3000,
    allowedHosts: true,
  },
  preview: {
    allowedHosts: true,
  },
});
