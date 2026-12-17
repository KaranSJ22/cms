import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.js"],
    env: {
      SSO_SECRET_KEY: "0123456789abcdef",
    },
  },
});
