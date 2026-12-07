import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // Two pages: the landing page at / and the converter app at
      // /app/ (built to dist/app/index.html, which Vercel serves at /app/).
      input: {
        landing: path.resolve(root, 'index.html'),
        app: path.resolve(root, 'app/index.html'),
      },
    },
  },
})
