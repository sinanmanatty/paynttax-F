// Test-only config, separate from vite.config.ts so `npm run build` (tsc -b
// && vite build) is completely unaffected -- this file adds no plugins to
// the production build, it's picked up only by `vitest`/`npm run test`.
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: false,
    setupFiles: ["src/test/setupCurrency.ts"],
    include: ["src/**/*.test.{js,jsx,ts,tsx}"],
    // This sandboxed dev environment does not reliably support vitest's
    // default worker-pool process/thread spawning -- run everything
    // in-process to avoid it hanging. Safe here: the whole suite is a
    // few small, fast files.
    pool: "threads",
    fileParallelism: false,
  },
});
