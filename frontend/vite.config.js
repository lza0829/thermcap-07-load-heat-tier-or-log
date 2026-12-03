import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 联调时 /api 代理到后端（默认 12800，可用 VITE_API_TARGET 覆盖）。
const apiTarget = process.env.VITE_API_TARGET || "http://127.0.0.1:12800";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
});
