import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** Front do operador — login PIN. Porta 5174. Client Electron aponta aqui. */
export default defineConfig({
  base: process.env.NODE_ENV === 'production' ? '/usuario/' : '/',
  plugins: [react()],
  define: {
    'import.meta.env.VITE_APP_MODO': JSON.stringify('usuario'),
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared/src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: true,
    fs: { allow: [path.resolve(__dirname, '..')] },
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/avatars': { target: 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
})
