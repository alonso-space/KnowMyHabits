import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/auth': 'http://localhost:3000',
      '/workouts': 'http://localhost:3000',
      '/sleep': 'http://localhost:3000',
      '/streaks': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
    },
  },
})
