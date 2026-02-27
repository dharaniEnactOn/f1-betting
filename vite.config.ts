import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Proxy API requests to Vercel dev server
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Vendor chunks
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
              return 'react-vendor';
            }
            if (id.includes('framer-motion')) {
              return 'framer-motion';
            }
            if (id.includes('@supabase')) {
              return 'supabase';
            }
            if (id.includes('react-hot-toast')) {
              return 'toast';
            }
            // Other node_modules go into vendor chunk
            return 'vendor';
          }
          
          // Page chunks - split by page type
          if (id.includes('/pages/')) {
            if (id.includes('LoginPage') || id.includes('RegisterPage')) {
              return 'auth-pages';
            }
            if (id.includes('HomePage') || id.includes('LeaderboardPage')) {
              return 'main-pages';
            }
            if (id.includes('BettingPage') || id.includes('ResultsPage')) {
              return 'betting-pages';
            }
            if (id.includes('WalletPage') || id.includes('HowItWorksPage')) {
              return 'utility-pages';
            }
            if (id.includes('AdminPage')) {
              return 'admin-pages';
            }
          }
        },
      },
    },
    chunkSizeWarningLimit: 600, // Increase limit slightly to 600kb
  },
})
