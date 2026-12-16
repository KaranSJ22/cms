import process from "node:process";
import { defineConfig } from "@playwright/test";
export default defineConfig({
 testDir:"./e2e", workers:1, use:{baseURL:"http://127.0.0.1:5196",channel:process.env.CMS_BROWSER_CHANNEL || "msedge"},
 webServer:{command:"node test/browser-server.js",cwd:"../../backend",url:"http://127.0.0.1:5196/health",
 reuseExistingServer:false, env:{NODE_ENV:"test",FRONTEND_URL:"http://127.0.0.1:5196"}}
});
