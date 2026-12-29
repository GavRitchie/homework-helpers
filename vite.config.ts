import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The workout is its own page so it can be installed as its own app.
  build: { rolldownOptions: { input: ["index.html", "workout/index.html"] } },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: true,
  },
});
