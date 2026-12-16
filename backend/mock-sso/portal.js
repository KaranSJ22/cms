import express from "express";
import helmet from "helmet";
import { readFileSync } from "node:fs";
import { env } from "../src/config/env.js";
import { encryptToken } from "../src/utils/ssoCrypto.js";

const callback = "http://localhost:5173/sso/callback";
const accounts = new Map([
  ["P000001", "Registered employee"],
  ["P000008", "First visit on a fresh seed"],
  ["C000001", "Ineligible for CMS SSO"],
]);
const password = "DemoOnly!";
const template = readFileSync(new URL("./index.html", import.meta.url), "utf8")
  .replace("{{password}}", password)
  .replace("{{accounts}}", Array.from(accounts, ([id, label]) =>
    `<option value="${id}">${id} · ${label}</option>`).join(""));

export function createMockPortal() {
  if (!["development", "test"].includes(env.NODE_ENV)) {
    throw new Error("Mock SSO is for local development only.");
  }
  if (Buffer.byteLength(env.SSO_SECRET_KEY || "") !== 16) {
    throw new Error("Set a local 16-byte SSO_SECRET_KEY in backend/.env before starting mock SSO.");
  }

  const app = express();
  app.use(helmet({
    contentSecurityPolicy: { directives: {
      "form-action": ["'self'", callback],
      "upgrade-insecure-requests": null,
    } },
    strictTransportSecurity: false,
    referrerPolicy: { policy: "same-origin" },
  }));
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!["localhost", "127.0.0.1"].includes(req.hostname)) return res.sendStatus(403);
    next();
  });
  app.get("/", (_req, res) => res.send(template.replace("{{error}}", "")));
  app.post("/login", express.urlencoded({ extended: false, limit: "1kb" }), (req, res) => {
    if (req.get("origin") !== `http://${req.get("host")}`) return res.sendStatus(403);
    const { LOGINID, PASSWORD } = req.body || {};
    if (!accounts.has(LOGINID) || PASSWORD !== password) {
      return res.status(401).send(template.replace("{{error}}",
        '<p role="alert">Choose a sample account and enter the demo password shown below.</p>'));
    }
    const target = new URL(callback);
    target.searchParams.set("token", encryptToken(LOGINID));
    res.redirect(303, target.href);
  });
  return app;
}
