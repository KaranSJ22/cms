import { describe, it, expect, vi, afterEach } from "vitest";
import request from "supertest";

describe("Swagger Docs Environment Guard", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    vi.resetModules();
  });

  it("should not mount /api-docs or /api-docs.json when NODE_ENV=production", async () => {
    process.env.NODE_ENV = "production";
    vi.resetModules();

    const { default: prodApp } = await import("../../app.js");

    const uiRes = await request(prodApp).get("/api-docs");
    const uiSlashRes = await request(prodApp).get("/api-docs/");
    const jsonRes = await request(prodApp).get("/api-docs.json");

    expect(uiRes.status).toBe(404);
    expect(uiSlashRes.status).toBe(404);
    expect(jsonRes.status).toBe(404);
  });

  it("should expose /api-docs and /api-docs.json when NODE_ENV is not production", async () => {
    process.env.NODE_ENV = "development";
    vi.resetModules();

    const { default: devApp } = await import("../../app.js");

    const uiRes = await request(devApp).get("/api-docs/");
    const jsonRes = await request(devApp).get("/api-docs.json");

    expect(uiRes.status).toBe(200);
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.openapi).toBe("3.0.0");
  });
});
