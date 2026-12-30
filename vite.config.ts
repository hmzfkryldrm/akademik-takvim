import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const isMobileBuild = process.env.BUILD_TARGET === 'mobile';

export default defineConfig({
  base: isMobileBuild ? './' : '/akademik-takvim/',
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
});
