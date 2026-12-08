import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev (`npm run dev`) the API and WebSocket are proxied to the Spring Boot backend.
// In Docker, nginx does the same job (see nginx.conf.template).
const backend = process.env.VITE_BACKEND || 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/ws': { target: backend, ws: true },
    },
  },
});
