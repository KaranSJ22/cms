// ============================================================
// ISRO CMS - PM2 Ecosystem Configuration
// ============================================================
const fs = require("fs");
const path = require("path");

const isContainer =
  fs.existsSync("/.dockerenv") || Boolean(process.env.PM2_HOME);
const logDir = process.env.LOG_DIR || "/opt/cms/logs";

const appConfig = {
  name: "cms-backend",
  script: "src/server.js",

  // Process management
  instances: 1,
  exec_mode: "fork",
  autorestart: true,
  watch: false,
  max_memory_restart: "500M",

  env: {
    NODE_ENV: "production",
  },

  // Graceful shutdown
  kill_timeout: 5000,
  listen_timeout: 10000,

  merge_logs: true,
};

if (!isContainer) {
  appConfig.out_file = path.join(logDir, "cms-out.log");
  appConfig.error_file = path.join(logDir, "cms-error.log");
}

module.exports = {
  apps: [appConfig],
};
