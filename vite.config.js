import { defineConfig } from 'vite'
import relais from './relais-plugin.js'

export default defineConfig({
  base: './',
  plugins: [relais()],
  // Les navigateurs de télés connectées ont souvent plusieurs années de retard.
  build: { target: 'chrome64', cssTarget: 'chrome64', modulePreload: false, chunkSizeWarningLimit: 900 },
})
