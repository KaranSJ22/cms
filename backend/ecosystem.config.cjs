// ============================================================
// ISRO CMS - PM2 Ecosystem Configuration
// ============================================================

module.exports = {
  apps: [
    {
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

      // ======================================================
      // Production Logging
      // ======================================================

      out_file: "/opt/cms/logs/cms-out.log",
      error_file: "/opt/cms/logs/cms-error.log",

      merge_logs: true,
    },
  ],
};
