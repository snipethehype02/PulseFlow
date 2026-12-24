import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Tauri dev server — do not expose outside localhost
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
  },
  // Vite build for Tauri
  build: {
    target: "chrome105", // WebView2 Chromium baseline
    outDir: "dist",
  },
  // Prevent Vite from obscuring Rust errors
  clearScreen: false,
  envPrefix: ["VITE_", "TAURI_"],
});
