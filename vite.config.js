import { defineConfig } from 'vite';

export default defineConfig({
  base: '/beehive-rc/',
  root: 'src',
  publicDir: '../public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
