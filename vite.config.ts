import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  if (process.env.VERCEL === '1') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const url = env.VITE_SUPABASE_URL;
    const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
    let publicKey = key?.startsWith('sb_publishable_');
    try {
      publicKey ||= Boolean(key?.startsWith('eyJ') &&
        JSON.parse(Buffer.from(key.split('.')[1]!, 'base64url').toString()).role === 'anon');
    } catch {
      publicKey = false;
    }
    if (!url?.startsWith('https://') || url.includes('placeholder') || !publicKey) {
      throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel project Environment Variables, then redeploy.');
    }
  }
  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            data: ['@supabase/supabase-js', '@tanstack/react-query'],
            forms: ['react-hook-form', 'zod', '@hookform/resolvers/zod'],
            controls: ['@radix-ui/react-dialog', '@radix-ui/react-select', '@radix-ui/react-tabs'],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      allowedHosts: [
        'faster-mixer-pct-maybe.trycloudflare.com',
      ],
      host: '0.0.0.0',
    },
  };
});
