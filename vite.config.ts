import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  envPrefix: ['VITE_'],
  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler']] } }), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src'), '@components': path.resolve(__dirname, './src/components') } },
  clearScreen: false,
  server: { port: 4000, strictPort: true, host: host || false, hmr: host ? { protocol: 'ws', host, port: 4001 } : undefined, watch: { ignored: ['**/src-tauri/**'] } },
  build: { rollupOptions: { output: { manualChunks: { lucide: ['lucide-react'], shadcn: ['@radix-ui/react-slot', 'class-variance-authority', 'clsx', 'tailwind-merge'] } } } }
});