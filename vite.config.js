import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";

const site = JSON.parse(readFileSync(new URL("./site.config.json", import.meta.url), "utf8"));

// 公開先の住所は site.config.json で決める（ビルド後の頁作りも同じものを読む）
export default defineConfig({
  base: site.base,
  plugins: [react()],
  optimizeDeps: { exclude: ["@jsquash/webp"] }, // 変換用のwasmを正しく読むため
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
