import { verifyIntegrationTarget } from "./aseGuard.js";
import { closePool } from "../db/connection.js";
export default async function setup() {
  try { await verifyIntegrationTarget(); } finally { await closePool(); }
}
