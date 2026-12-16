import { defineConfig } from "vitest/config";
import isolated from "./mock-sso/vitest.config.js";

// Avoid the global integration setup, which updates the configured database.
export default defineConfig({
  test: { ...isolated.test, include: [...isolated.test.include, "test/access.test.js"] },
});
