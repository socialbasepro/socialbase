import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Plugin to remove Vite's dev client script from the page.
// This prevents automatic page reloads caused by WebSocket disconnections
// in containerized/Kubernetes environments.
function stripViteClient() {
  return {
    name: "strip-vite-client",
    transformIndexHtml(html: string) {
      return html.replace(
        /<script type="module" src="\/@vite\/client"><\/script>/,
        "<!-- vite client removed to prevent auto-reload -->"
      );
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
    hmr: false,
    watch: null,
  },
  plugins: [react(), stripViteClient()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    sourcemap: mode === "development",
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          supabase: ["@supabase/supabase-js"],
          ui: ["@radix-ui/react-dialog", "@radix-ui/react-dropdown-menu", "@radix-ui/react-popover"],
        },
      },
    },
  },
}));
