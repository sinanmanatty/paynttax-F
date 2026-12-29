import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import dns from "node:dns";
import http from "node:http";
import { createHash } from "node:crypto";

// Writes dist/sw.js so the app itself opens without internet. Only the built
// files are cached; API calls are never intercepted or stored.
function offlineShell(): Plugin {
  return {
    name: "paynttax-offline-shell",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const files = [
        ...Object.keys(bundle).filter((name) => !name.endsWith(".map")).map((name) => `/${name}`),
        "/favicon.svg",
        "/icons.svg",
      ];
      const page = bundle["index.html"];
      const version = createHash("sha256")
        .update(JSON.stringify(files))
        .update(page && page.type === "asset" ? String(page.source) : "")
        .digest("hex")
        .slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: serviceWorkerSource(`paynttax-shell-${version}`, files),
      });
    },
  };
}

function serviceWorkerSource(cacheName: string, files: string[]) {
  return `const CACHE = ${JSON.stringify(cacheName)};
const FILES = ${JSON.stringify(files)};
const NAVIGATE_WAIT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("paynttax-shell-") && key !== CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // Network first, so a new release is picked up whenever there is internet. A network that gives no answer
    // (router on, internet down) is given up after NAVIGATE_WAIT_MS for the kept page.
    const kept = () => caches.match("/index.html", { ignoreVary: true });
    event.respondWith(new Promise((resolve) => {
      let done = false;
      const finish = (answer) => { if (!done) { done = true; clearTimeout(timer); resolve(answer); } };
      const timer = setTimeout(() => finish(kept().then((hit) => hit || fetch(request))), NAVIGATE_WAIT_MS);
      fetch(request).then(finish, () => finish(kept()));
    }));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { ignoreVary: true }).then((hit) => hit || fetch(request)));
  }
});
`;
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineShell()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,

    watch: {
      usePolling: true,
      interval: 300,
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
