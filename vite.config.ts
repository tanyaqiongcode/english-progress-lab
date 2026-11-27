import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages 项目站点部署在 /english-progress-lab/ 子路径下。
// 本地 dev/preview 时可用 BASE_PATH=/ 覆盖，便于根路径访问。
const repoBase = "/english-progress-lab/";
const base = process.env.BASE_PATH ?? repoBase;

export default defineConfig({
  base,
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
