import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages 使用自定义域名 solo.weavefox.ai（site/public/CNAME），站点位于域名根路径
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
});
