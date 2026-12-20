// ============================================================
// ISRO CMS - PM2 Ecosystem Configuration
// ============================================================
const path = require("path");
const dotenv = require("dotenv");

// Load the same backend .env used by the application. LOG_DIR points to the
// application's rotating logs; PM2's stdout/stderr go in a sibling `pm2` folder.
dotenv.config({ path: path.join(__dirname, ".env") });
const appLogDir = path.resolve(
  process.env.LOG_DIR || path.join(__dirname, "..", "logs", "app"),
);
const pm2LogDir = path.join(path.dirname(appLogDir), "pm2");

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
  out_file: path.join(pm2LogDir, "cms-backend-out.log"),
  error_file: path.join(pm2LogDir, "cms-backend-error.log"),
};

module.exports = {
  apps: [appConfig],
};
