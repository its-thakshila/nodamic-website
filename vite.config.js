import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import seo from './seo/plugin.js'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), seo()],
  // Served from the root of the custom domain (nodamic.com via GitHub Pages)
  base: '/',
  build: {
    rolldownOptions: {
      // Strip debug console.log calls from production builds only.
      // console.warn / console.error are kept so real problems (e.g. WebGL context loss) still show.
      treeshake: {
        manualPureFunctions: ['console.log'],
      },
    },
  },
})
