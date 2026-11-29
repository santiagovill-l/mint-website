import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  envPrefix: ['VITE_', 'MINT_VITE_'],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) return undefined;
          if (normalized.includes('/@phosphor-icons/')) return 'vendor-icons';
          if (normalized.includes('/@vercel/')) return 'vendor-vercel';
          if (normalized.includes('/posthog-js/')) return 'vendor-posthog';
          if (normalized.includes('/vue-router/')) return 'vendor-router';
          if (normalized.includes('/node_modules/vue/') || normalized.includes('/@vue/')) return 'vendor-vue';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5174,
    strictPort: false,
  },
});
