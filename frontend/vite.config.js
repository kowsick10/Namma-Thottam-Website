import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development the Vite dev server proxies /api and /uploads to the Spring Boot backend,
// so the browser talks to a single origin and no CORS configuration is needed locally.
// In production (Vercel) the backend runs on a different domain: VITE_API_BASE_URL must point to it.
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.VITE_DEV_BACKEND_URL || 'http://localhost:8080';

  if (command === 'build' && process.env.VERCEL && !/^https:\/\//i.test(env.VITE_API_BASE_URL || '')) {
    throw new Error(
      '\n\nVITE_API_BASE_URL is not set (or is not https). On Vercel the backend runs elsewhere, so the build needs its URL.\n' +
        'Vercel -> Project -> Settings -> Environment Variables -> add\n' +
        '  VITE_API_BASE_URL = https://<your-backend>.onrender.com/api\n' +
        'then redeploy.\n',
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/uploads': { target: backend, changeOrigin: true },
      },
    },
  };
});
