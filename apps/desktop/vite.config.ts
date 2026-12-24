import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
  },
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
    open: true,
  },
  build: {
    target: "chrome105",
    outDir: "dist",
  },
  clearScreen: false,
  envPrefix: ["VITE_", "TAURI_"],
});
