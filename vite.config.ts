import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages will serve the app from https://rschmacker.github.io/gemeinsam/
  // so all asset URLs need this prefix. Must match the GitHub repo name.
  base: '/gemeinsam/',
  server: {
    // Listen on the local network too, so you can open the dev server on your iPhone
    host: true,
    // Own port, so it can run next to the other apps
    port: 5175,
    strictPort: true,
  },
})
