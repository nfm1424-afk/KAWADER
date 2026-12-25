import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// start-web.cmd sets LOCAL_API_PROXY so /api reaches the local Flask server.
const apiTarget = process.env.LOCAL_API_PROXY || 'http://127.0.0.1:8081'

export default defineConfig({
  plugins: [react({ jsxImportSource: '@i18n' })],
  resolve: { alias: { '@i18n': path.resolve(__dirname, 'src/i18n') } },
  // the translating JSX runtime must share one copy of src/i18n with the app, so keep it out of the dependency pre-bundle
  optimizeDeps: { exclude: ['@i18n/jsx-runtime', '@i18n/jsx-dev-runtime'] },
  server: { proxy: { '/api': apiTarget } },
  preview: { proxy: { '/api': apiTarget } },
})
