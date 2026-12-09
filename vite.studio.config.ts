// Estudio de expansiones (DLC): npm run studio
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { studioApi } from './studio/server';

export default defineConfig({
  root: path.resolve(__dirname, 'studio'),
  // Sirve /fonts, /images y /dlc del juego para previsualizar
  publicDir: path.resolve(__dirname, 'public'),
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: false,
    open: true,
    fs: { allow: [path.resolve(__dirname)] },
  },
  plugins: [react(), studioApi(path.resolve(__dirname))],
});
