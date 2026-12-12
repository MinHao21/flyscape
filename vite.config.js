import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.FLYSCAPE_BASE_PATH || "/",
});
