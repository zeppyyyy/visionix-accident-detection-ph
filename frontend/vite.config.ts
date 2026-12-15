import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The browser talks only to this origin. /api (REST, media and the detection WebSocket) is
// forwarded to the FastAPI backend, so the session cookie is same-origin and the same setup
// works on localhost, the LAN, and a single HTTPS tunnel.
const BACKEND = process.env.VITE_BACKEND_URL ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    // Quick tunnels get a random *.trycloudflare.com hostname; Vite rejects unknown hosts by default.
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': { target: BACKEND, changeOrigin: false, ws: true },
    },
  },
})
