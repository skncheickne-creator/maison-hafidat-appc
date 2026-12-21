import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-64.png', 'images/ambiance.jpg'],
      manifest: {
        id: '/',
        name: 'Maison Hafidat',
        short_name: 'Maison Hafidat',
        description: 'L’espace d’accompagnement coranique de Maison Hafidat',
        lang: 'fr',
        start_url: '/?source=icone', // repère une icône ouverte dans Safari au lieu du mode autonome (modeAutonome.ts)
        scope: '/',
        display: 'standalone',
        display_override: ['standalone'],
        categories: ['education'],
        dir: 'ltr',
        prefer_related_applications: false,
        orientation: 'portrait',
        background_color: '#FFF0DC',
        theme_color: '#6E2633',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,png,jpg,svg,woff2}'],
        importScripts: ['/push-sw.js'] // notifications sur l'écran (voir public/push-sw.js)
      }
    })
  ]
})
