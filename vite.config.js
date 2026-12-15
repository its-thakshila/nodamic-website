import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Ensures assets load correctly on GitHub Pages sub-path
  base: '/nodamic-website/',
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
