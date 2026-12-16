import { env } from "../config/env.js";
import { withConnection } from "../db/connection.js";

export async function verifyIntegrationTarget() {
  const expected = process.env.CMS_TEST_ASE_SERVER;
  if (!expected || env.NODE_ENV !== "test" || env.DB_DIALECT !== "sybase" || env.DB_NAME !== "CMS_DB") {
    throw new Error("Integration tests require a dedicated, marked ASE instance and CMS_TEST_ASE_SERVER.");
  }
  await withConnection(async conn => {
    const rows = await conn.query("SELECT @@servername AS server_name, db_name() AS db_name, marker FROM dbo.CMS_INTEGRATION_MARKER");
    if (rows.length !== 1 || rows[0].marker !== "integration-only" ||
        rows[0].server_name !== expected || rows[0].db_name !== "CMS_DB") {
      throw new Error("Integration database identity check failed.");
    }
  });
}
