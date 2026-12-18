import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function firebaseSwConfigPlugin(mode) {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const config = {
    apiKey: env.VITE_FIREBASE_API_KEY || '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: env.VITE_FIREBASE_APP_ID || ''
  };
  const body = `self.__FIREBASE_CONFIG__ = ${JSON.stringify(config)};\n`;

  const serveConfig = (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath === '/firebase-config.js') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(body);
      return;
    }
    next();
  };

  return {
    name: 'firebase-sw-config',
    configureServer(server) {
      server.middlewares.use(serveConfig);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveConfig);
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'firebase-config.js',
        source: body
      });
    }
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    firebaseSwConfigPlugin(mode),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.png', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Track',
        short_name: 'Track',
        description: 'Minimalist single-purpose daily binary tracker',
        start_url: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#E60000',
        orientation: 'portrait-primary',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        globIgnores: ['firebase-messaging-sw.js', 'firebase-config.js'],
        navigateFallbackDenylist: [/^\/firebase-messaging-sw\.js$/, /^\/firebase-config\.js$/]
      }
    })
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true
  },
  test: {
    include: ['src/__tests__/**/*.test.{js,jsx,ts,tsx}']
  }
}));
