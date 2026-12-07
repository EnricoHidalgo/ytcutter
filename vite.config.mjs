import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A interface mora em web/ e compila para dist/, que o server.js serve.
// No "npm run dev", as chamadas /api vão para o servidor em 8787.
export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': 'http://localhost:8787' } },
});
