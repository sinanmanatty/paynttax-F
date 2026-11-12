import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import dns from "node:dns";
import http from "node:http";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,

    watch: {
      usePolling: true,
      interval: 300,
    },

    hmr: {
      clientPort: 5173,
    },

    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET ?? "http://backend:8000",
        // Prefer asynchronous Docker DNS; preserve system lookup as a fallback.
        agent: new http.Agent({
          keepAlive: true,
          lookup: (hostname, options, callback) => {
            if (hostname !== "backend") return dns.lookup(hostname, options, callback);
            dns.resolve4(hostname, (error, addresses) => {
              if (error || !addresses?.length) return dns.lookup(hostname, options, callback);
              if (options.all) {
                callback(null, addresses.map((address) => ({ address, family: 4 })));
              } else {
                callback(null, addresses[0], 4);
              }
            });
          },
        }),
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
