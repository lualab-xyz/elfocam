import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'

function normalizeBasePath(path: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${normalized.replace(/\/+$/, '')}/`
}

function acceptStrippedBase(base: string): Plugin {
  return {
    name: 'accept-stripped-base',
    configureServer(server) {
      if (base === '/') return

      const originBase = base.slice(0, -1)
      const withBase = (url: string) => {
        if (
          !url.startsWith('/') ||
          url === originBase ||
          url.startsWith(`${originBase}?`) ||
          url.startsWith(base)
        ) {
          return url
        }
        // CodePods maps the public base to / before forwarding the request.
        return `${originBase}${url}`
      }

      server.middlewares.use((request, _response, next) => {
        if (request.url) request.url = withBase(request.url)
        next()
      })

      // Upgrade requests do not pass through the Connect middleware above.
      server.httpServer?.prependListener('upgrade', (request) => {
        const protocol = request.headers['sec-websocket-protocol']
        if ((protocol === 'vite-hmr' || protocol === 'vite-ping') && request.url) {
          request.url = withBase(request.url)
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const base = normalizeBasePath(env.VITE_BASE_PATH || '/')

  return {
    base,
    plugins: [react(), acceptStrippedBase(base)],
    server: {
      // CodePods forwards its external/internal proxy Host headers to Vite.
      allowedHosts: true,
    },
  }
})
