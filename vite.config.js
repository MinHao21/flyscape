import { defineConfig } from "vite";

export default defineConfig({
  server: process.env.VITE_STATUS_API === "1" ? {
    proxy: { "/api/v1/status": "http://127.0.0.1:3198" },
  } : undefined,
  base: process.env.FLYSCAPE_BASE_PATH || "/",
});
