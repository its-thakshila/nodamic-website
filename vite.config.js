import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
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
