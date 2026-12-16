import { beforeAll, afterAll } from "vitest";
import { verifyIntegrationTarget } from "./aseGuard.js";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import { pool, closePool } from "../db/connection.js";

// Ensure SSO_SECRET_KEY is defined in test environment before token helpers run
if (!process.env.SSO_SECRET_KEY || Buffer.from(process.env.SSO_SECRET_KEY, "utf8").length !== 16) {
  process.env.SSO_SECRET_KEY = "0123456789abcdef";
}

// Ensure seed local users have a valid bcrypt hash for 'admin123' and PRM users stay strictly SSO
beforeAll(async () => {
  await verifyIntegrationTarget();
  const hash = await bcrypt.hash("admin123", 10);
  await pool.query(
    `UPDATE CMS_USER
     SET PWDHASH = ?, AUTHPROV = 'LOCAL', MUSTCHANGEPWD = 0
     WHERE LOGINID IN (
       'admin', 'mgr1', 'mgr2', 'asst1', 'asst2',
       'staff1', 'staff2', 'staff3',
       'C000001', 'C000002', 'C000003', 'C000004', 'C000005',
       'O000001', 'O000002', 'vis1'
     )`,
    [hash]
  );

  await pool.query(
    `UPDATE CMS_USER
     SET PWDHASH = NULL, AUTHPROV = 'SSO', MUSTCHANGEPWD = 0
     WHERE LOGINID IN (
       'P000001', 'P000002', 'P000003', 'P000004', 'P000005', 'P000006', 'P000007'
     )`
  );

  // Ensure user 1 (admin) has SYSADM role (roleid 1) in CMS_USERROLE
  if (env.DB_DIALECT === "sybase") {
    await pool.query(
      `IF EXISTS (SELECT 1 FROM dbo.CMS_USERROLE WHERE USERID = 1 AND ROLEID = 1)
         UPDATE dbo.CMS_USERROLE SET ISACTIVE = 1 WHERE USERID = 1 AND ROLEID = 1
       ELSE
         INSERT INTO dbo.CMS_USERROLE (USERID, ROLEID, ISACTIVE) VALUES (1, 1, 1)`
    );
  } else {
    await pool.query(
      `INSERT INTO CMS_USERROLE (USERID, ROLEID, ISACTIVE)
       VALUES (1, 1, 1)
       ON DUPLICATE KEY UPDATE ISACTIVE = 1`
    );
  }
});

// Ensure database connection pool is cleanly closed after tests finish
afterAll(async () => {
  try {
    await closePool();
  } catch {
    // Ignore if already ended
  }
});
