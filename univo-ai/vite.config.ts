import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Vite configuration for UNIVO.AI frontend.
 * Proxies API requests and Socket.IO WebSocket traffic to the FastAPI backend during local dev.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/Login': 'http://127.0.0.1:8000',
      '/Register': 'http://127.0.0.1:8000',
      '/TeamWork': 'http://127.0.0.1:8000',
      '/AI': 'http://127.0.0.1:8000',
      '/profile': 'http://127.0.0.1:8000',
      '/socket.io': {
        target: 'http://127.0.0.1:8000',
        ws: true,
      },
    },
  },
})
