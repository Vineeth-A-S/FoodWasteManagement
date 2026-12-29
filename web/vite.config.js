import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendUrl = (env.VITE_BACKEND_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

  let devPort = 5173;
  try {
    if (env.VITE_FRONTEND_URL) {
      const parsed = new URL(env.VITE_FRONTEND_URL);
      if (parsed.port) devPort = Number(parsed.port);
    }
  } catch {
    // Keep default port 5173
  }

  return {
    plugins: [react()],
    server: {
      port: devPort,
      proxy: {
        "/api": {
          target: backendUrl,
          changeOrigin: true,
        },
        "/media": {
          target: backendUrl,
          changeOrigin: true,
        },
      },
    },
  };
});
