import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: { "/api": "http://127.0.0.1:3000" }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
        
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/react-router/")
          ) {
            return "react";
          }
        
          if (id.includes("/recharts/")) return "charts";
          if (id.includes("/react-markdown/")) return "markdown";
          if (id.includes("/react-hot-toast/")) return "hot-toast";
        }
      },
    },
  },
})
