import { defineConfig } from "vitest/config";

// Keep the mock tests independent of the integration suite's database seed setup.
export default defineConfig({
  test: {
    include: ["mock-sso/*.test.js", "src/utils/__tests__/ssoCrypto.test.js"],
    env: {
      NODE_ENV: "test",
      SSO_SECRET_KEY: "test-only-key-16",
      JWT_SECRET: "mock-sso-test-only",
    },
  },
});
