import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          firebase: ['firebase/compat/app', 'firebase/compat/auth', 'firebase/compat/database'],
          emoji: ['emoji-picker-react']
        }
      }
    },
    chunkSizeWarningLimit: 1000
  }
})
