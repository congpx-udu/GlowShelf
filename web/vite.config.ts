import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      injectManifest: { globPatterns: ['**/*.{js,css,html,png,svg,ico}'] },
      devOptions: { enabled: false },
      manifest: {
        name: 'GlowShelf',
        short_name: 'GlowShelf',
        description: 'Tủ mỹ phẩm & săn sale cho người thương',
        lang: 'vi',
        start_url: '/tu-do',
        scope: '/',
        display: 'standalone',
        // Khớp --color-background / --color-primary trong tokens.css (manifest không đọc được CSS var).
        background_color: '#FDF2F8',
        theme_color: '#EC4899',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
