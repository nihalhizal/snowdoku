import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

// The browser tests then run with the headers of the live site.
const everywhere = vercel.headers.find(({ source }) => source === '/(.*)')?.headers ?? []

export default defineConfig({
  preview: { headers: Object.fromEntries(everywhere.map(({ key, value }) => [key, value])) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version waits until the app is closed, so it never reloads a running game.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      manifest: {
        id: '/',
        name: 'Snowdoku',
        short_name: 'Snowdoku',
        description: 'A calm sudoku with a snowman who watches the board.',
        display: 'standalone',
        // Match --color-sky-top in src/index.css.
        theme_color: '#0d1440',
        background_color: '#0d1440',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff2,svg,png}'],
        // Turkish and English need only the Latin parts of the font.
        globIgnores: ['**/*-{cyrillic,vietnamese}*.woff2'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
  },
})
