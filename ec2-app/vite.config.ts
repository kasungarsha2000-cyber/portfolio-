import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Built assets go to ../ec2-design (deployed); the host page gets its tags from scripts/inject-assets.mjs.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: '../ec2-design',
    emptyOutDir: true,
    manifest: true,
    rollupOptions: { input: 'src/main.tsx' },
  },
});
