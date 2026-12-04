import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: false,
  },
  build: {
    rollupOptions: {
      input: {
        doc25d: resolve(import.meta.dirname, "doc25d.html"),
      },
    },
  },
});
