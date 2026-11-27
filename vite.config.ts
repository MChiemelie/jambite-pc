import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;

// https://vitejs.dev/config/
export default defineConfig({
  // `VITE_` is the app convention; `GOOGLE_CLIENT_ID` is matched so the Google
  // Desktop client id can be dropped in `.env` without a second name. Secrets
  // (e.g. GOOGLE_CLIENT_SECRET) are not matched and never reach the webview.
  envPrefix: ["VITE_", "GOOGLE_CLIENT_ID"],
  plugins: [
    react({
      babel: {
        plugins: [["babel-plugin-react-compiler"]],
      },
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"), // Alias "@" points to the "src" directory
      "@components": path.resolve(__dirname, "./src/components"), // Example for a "components" directory
    },
  },
  clearScreen: false,
  server: {
    port: 4000,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 4001,
        }
      : undefined,
    watch: {
      // 3. tell vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          recharts: ["recharts"],
          lucide: ["lucide-react"],
          shadcn: [
            "@radix-ui/react-slot",
            "class-variance-authority",
            "clsx",
            "tailwind-merge",
          ],
        },
      },
    },
  },
});
