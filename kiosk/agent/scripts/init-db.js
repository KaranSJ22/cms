import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getDb, closeDb } from "../src/db/sqlite.js";
import { logger } from "../src/utils/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const initializeDatabase = () => {
  logger.info("Initializing Kiosk SQLite database...");

  const schemaPath = path.resolve(__dirname, "../src/db/schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf-8");

  const db = getDb();

  // If upgrading existing database, recreate cached_customers if login_id column is missing
  try {
    const custCols = db.prepare("PRAGMA table_info(cached_customers);").all().map((c) => c.name);
    if (custCols.length > 0 && !custCols.includes("login_id")) {
      logger.info("Upgrading cached_customers schema: dropping legacy cache table...");
      db.exec("DROP TABLE IF EXISTS cached_customers;");
    }
  } catch {
    // Table doesn't exist yet, proceed
  }

  // If upgrading existing database, migrate outbox_bookings if token_no has legacy NOT NULL constraint
  try {
    const outboxCols = db.prepare("PRAGMA table_info(outbox_bookings);").all();
    const tokenCol = outboxCols.find((c) => c.name === "token_no");
    if (tokenCol && tokenCol.notnull === 1) {
      logger.info("Migrating outbox_bookings schema: removing legacy NOT NULL constraint on token_no...");
      db.exec(`
        CREATE TABLE outbox_bookings_v2 (
          offline_uuid TEXT PRIMARY KEY,
          kiosk_code TEXT NOT NULL,
          token_no TEXT,
          customer_id INTEGER NOT NULL,
          service_id INTEGER NOT NULL,
          serv_date TEXT NOT NULL,
          items_json TEXT NOT NULL,
          total_amount REAL NOT NULL,
          payment_method TEXT NOT NULL,
          created_at TEXT NOT NULL,
          sync_status TEXT DEFAULT 'PENDING',
          retry_count INTEGER DEFAULT 0,
          synced_at TEXT,
          sync_error TEXT
        );
        INSERT INTO outbox_bookings_v2 SELECT * FROM outbox_bookings;
        DROP TABLE outbox_bookings;
        ALTER TABLE outbox_bookings_v2 RENAME TO outbox_bookings;
        CREATE INDEX IF NOT EXISTS ix_outbox_status_created ON outbox_bookings(sync_status, created_at);
      `);
    }
  } catch {
    // Table doesn't exist yet, schema.sql will create it
  }

  // If upgrading existing database, ensure cached_day_slots has canteen_id column
  try {
    const slotCols = db.prepare("PRAGMA table_info(cached_day_slots);").all().map((c) => c.name);
    if (slotCols.length > 0 && !slotCols.includes("canteen_id")) {
      logger.info("Migrating cached_day_slots schema: adding canteen_id column...");
      db.exec("ALTER TABLE cached_day_slots ADD COLUMN canteen_id INTEGER NOT NULL DEFAULT 1;");
      db.exec("CREATE INDEX IF NOT EXISTS ix_slots_canteen ON cached_day_slots(canteen_id);");
    }
  } catch {
    // Table doesn't exist yet, schema.sql will create it
  }

  // If upgrading existing database, ensure cached_today_bookings has serv_date and purge legacy undated rows
  try {
    const srvCols = db.prepare("PRAGMA table_info(cached_today_bookings);").all().map((c) => c.name);
    if (srvCols.length > 0 && !srvCols.includes("serv_date")) {
      logger.info("Migrating cached_today_bookings schema: adding serv_date and clearing stale rows...");
      db.exec("ALTER TABLE cached_today_bookings ADD COLUMN serv_date TEXT NOT NULL DEFAULT '';");
      db.exec("DELETE FROM cached_today_bookitems WHERE book_id IN (SELECT book_id FROM cached_today_bookings WHERE serv_date='')");
      db.exec("DELETE FROM cached_today_bookings WHERE serv_date = '';");
      db.exec("DELETE FROM cached_today_bookitems WHERE book_id NOT IN (SELECT book_id FROM cached_today_bookings);");
      db.exec("CREATE INDEX IF NOT EXISTS ix_srv_date ON cached_today_bookings(serv_date);");
    }
  } catch {
    // Table doesn't exist yet, schema.sql will create it
  }

  // Ensure case-insensitive and compound indexes are created/rebuilt
  try {
    db.exec(`
      DROP INDEX IF EXISTS ix_cust_rfid;
      DROP INDEX IF EXISTS ix_cust_login;
      DROP INDEX IF EXISTS ix_srv_rfid;
      DROP INDEX IF EXISTS ix_srv_login;
      CREATE INDEX IF NOT EXISTS ix_cust_rfid ON cached_customers(rfid_uid COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS ix_cust_login ON cached_customers(login_id COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS ix_srv_rfid ON cached_today_bookings(rfid_uid COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS ix_srv_login ON cached_today_bookings(login_id COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS ix_srv_bookno ON cached_today_bookings(book_no COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS ix_srv_rfid_status ON cached_today_bookings(rfid_uid COLLATE NOCASE, status_code);
      CREATE INDEX IF NOT EXISTS ix_srv_login_status ON cached_today_bookings(login_id COLLATE NOCASE, status_code);
    `);
  } catch {
    // Tables might not exist yet, schema.sql will create them
  }

  db.exec(schemaSql);
  db.transaction(() => {
    for (const table of ["outbox_serving_events","outbox_bookings"]) {
      const columns=db.prepare("pragma table_info("+table+")").all();
      for (const name of ["retry_count","next_attempt_at"])
        if (!columns.some(column=>column.name===name)) db.exec("ALTER TABLE "+table+" ADD COLUMN "+name+" INTEGER DEFAULT 0");
      db.prepare("UPDATE "+table+" SET sync_status=?, next_attempt_at=0 WHERE sync_status='SYNCING'").run(table==="outbox_bookings"?"RETRYABLE_ERROR":"ERROR");
    }
  })();

  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
    .all();

  logger.info({ tableCount: tables.length, tables: tables.map((t) => t.name) }, "Database tables initialized successfully");
  return tables;
};

// If run directly via `node scripts/init-db.js`
if (process.argv[1] === __filename) {
  try {
    initializeDatabase();
    closeDb();
    process.exit(0);
  } catch (err) {
    logger.error({ err }, "Database initialization failed");
    process.exit(1);
  }
}
