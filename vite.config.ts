import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'INTOS_HYBRID_');
  const questProxyTarget = env.INTOS_HYBRID_QUEST_PROXY_TARGET;
  return {
    base: env.INTOS_HYBRID_BASE_PATH || '/',
    plugins: [react()],
    server: {
      port: 5179,
      host: '127.0.0.1',
      strictPort: false,
      proxy: questProxyTarget
        ? { '/api/v1': { target: questProxyTarget, changeOrigin: false } }
        : undefined,
    },
  };
});
