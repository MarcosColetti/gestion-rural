import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => ({
  define: { __RURAL_PILOT__: JSON.stringify(mode === "pilot") },
  plugins: [tailwind()],
  base: "./",
}));
