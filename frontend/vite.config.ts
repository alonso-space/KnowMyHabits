import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import type { ProxyOptions } from 'vite'

export default defineConfig(({ command, mode }) => {
  // El proxy solo existe en `vite dev` y `vite preview`. En `vite build` (el Dockerfile) no hay .env en la raíz y no debe hacer falta
  if (command === 'build') return { plugins: [react(), tailwindcss()] }
  const root = fileURLToPath(new URL('../', import.meta.url))
  const appPort = loadEnv(mode, root, '')['APP_PORT']
  if (!appPort || !/^\d+$/.test(appPort) || Number(appPort) < 1 || Number(appPort) > 65535) {
    throw new Error('APP_PORT debe ser un puerto válido entre 1 y 65535')
  }
  const apiTarget = `http://localhost:${appPort}`
  const apiProxy: ProxyOptions = {
    target: apiTarget,
    xfwd: true,
    configure(proxy) {
      proxy.on('proxyReq', (request) => {
        request.setHeader('x-forwarded-proto', 'https')
      })
      proxy.on('proxyRes', (response) => {
        const cookies = response.headers['set-cookie']
        if (cookies) {
          response.headers['set-cookie'] = cookies.map((cookie) => cookie.replace(/;\s*Secure\b/gi, ''))
        }
      })
    },
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/auth': apiProxy,
        '/account': apiProxy,
        '/workouts': apiProxy,
        '/sleep': apiProxy,
        '/streaks': apiProxy,
        '/wallets': apiProxy,
        '/foods': apiProxy,
        '/meals': apiProxy,
        '/body': apiProxy,
        '/presets': apiProxy,
        '/admin': apiProxy,
        '/health': apiProxy,
      },
    },
  }
})
