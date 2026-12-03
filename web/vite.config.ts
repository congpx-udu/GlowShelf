import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // Một file .env duy nhất ở gốc repo (server cũng đọc ../.env): Vite đọc VITE_* từ đó, không dùng web/.env.
  envDir: fileURLToPath(new URL('..', import.meta.url)),
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // Chunk three.js (~245 kB gzip) không precache: chỉ máy dựng được 3D mới tải; offline thì hero dùng ảnh tĩnh.
      // Font tự host: chỉ precache woff2 latin/latin-ext/vietnamese (bỏ bản .woff dự phòng cho trình duyệt cũ).
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico}', '**/*-{latin,latin-ext,vietnamese}-*.woff2'],
        globIgnores: ['**/three-*.js'],
      },
      devOptions: { enabled: false },
      manifest: {
        name: 'GlowShelf',
        short_name: 'GlowShelf',
        description: 'Tủ mỹ phẩm & săn sale cho người thương',
        lang: 'vi',
        start_url: '/tu-do',
        scope: '/',
        display: 'standalone',
        // Khớp --color-background trong tokens.css (manifest không đọc được CSS var). Rose Noir: thanh trạng thái tối.
        background_color: '#16101A',
        theme_color: '#16101A',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Chunk chung của HeroScene/MiniBottle chứa three.js: đặt tên "three-*" cho dễ nhận (bundle chính không import nó).
        chunkFileNames: (chunk) =>
          chunk.moduleIds.some((id) => /node_modules[\/]three[\/]/.test(id)) ? 'assets/three-[hash].js' : 'assets/[name]-[hash].js',
      },
    },
  },
  // Cổng dev đổi được qua env để chạy song song nhiều bản (vd. worktree): WEB_PORT (mặc định 5173), API_PORT (mặc định 3000).
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    proxy: { '/api': `http://localhost:${process.env.API_PORT ?? 3000}` },
  },
});
