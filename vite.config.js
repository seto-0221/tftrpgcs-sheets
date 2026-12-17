import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// GitHub Pages では https://seto-0221.github.io/tftrpgcs-sheets/ の下に置かれる
export default defineConfig({
  base: "/tftrpgcs-sheets/",
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
