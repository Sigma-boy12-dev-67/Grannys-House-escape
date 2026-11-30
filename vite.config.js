import { defineConfig } from 'vite';

// base './' makes the build work on GitHub Pages under /<repo-name>/
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1200
  }
});
