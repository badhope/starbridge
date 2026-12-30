import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:3050'
  const proxy = {
    '/api': { target: proxyTarget, changeOrigin: true },
    '/oauth': { target: proxyTarget, changeOrigin: true },
  }

  return {
    plugins: [
      vue(),
      VitePWA({
        // 静态壳由 Workbox 预缓存并自动随构建哈希更新；登录、接口与公开落地页不缓存
        registerType: 'autoUpdate',
        injectRegister: 'script-defer',
        manifest: false,
        workbox: {
          globPatterns: ['**/*.{js,css,html,json,ico,png,svg}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/oauth\//,
            /^\/s\//,
            /^\/p\//,
            /^\/u\//,
            /^\/feed\.xml$/,
            /^\/badge\//,
            /^\/card\//,
            /^\/robots\.txt$/,
            /^\/sitemap\.xml$/,
          ],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        },
        devOptions: { enabled: false },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      proxy,
    },
  }
})