import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/auth': 'http://localhost:3000',
      '/account': 'http://localhost:3000',
      '/workouts': 'http://localhost:3000',
      '/sleep': 'http://localhost:3000',
      '/streaks': 'http://localhost:3000',
      '/foods': 'http://localhost:3000',
      '/meals': 'http://localhost:3000',
      '/body': 'http://localhost:3000',
      '/presets': 'http://localhost:3000',
      '/admin': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
    },
  },
})
