
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  // Default to '/' for Railway/Netlify/local; override via VITE_BASE_PATH for GitHub Pages
  base: process.env.VITE_BASE_PATH || '/',

  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
