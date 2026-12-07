import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base relativa: el mismo build funciona en la raíz de un servidor y en una subruta (GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
