import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages のプロジェクトサイト（https://<user>.github.io/<repo>/）でも
// ルート直下でも動くよう、アセットは相対パスで出力する。
// ルーティングは HashRouter を使うため、サーバー側のリライト設定は不要。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
  server: {
    port: 5173,
  },
});
