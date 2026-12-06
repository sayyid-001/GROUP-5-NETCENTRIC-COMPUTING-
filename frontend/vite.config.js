import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration: proxies /api requests to the Express backend during local development
// so session cookies stay on the same origin without needing CORS in development.
export default defineConfig({
  plugins: [react()],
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

