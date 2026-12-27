import { defineConfig } from 'vite';
import play from './server/plugin.js';
export default defineConfig({
  base: './',
  plugins: [play()],
  server: { port: 5220, strictPort: true, host: true, watch: { ignored: ['**/bots/**'] } },
  build: { chunkSizeWarningLimit: 2000 },
});
