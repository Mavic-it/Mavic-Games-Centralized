import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const api = `http://127.0.0.1:${env.PORT ?? 4000}`;
  return {
    root: "apps/web",
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      proxy: {
        "/api": api,
        "/socket.io": { target: api, ws: true },
      },
    },
    build: { outDir: "dist", emptyOutDir: true },
  };
});
