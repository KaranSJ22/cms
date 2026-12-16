-- ============================================================
-- CMS Kiosk Local SQLite Database Schema
-- Optimized for offline edge resilience on Raspberry Pi 5
-- ============================================================

-- 1. Cached Customers & Badges (Supports employees without RFID card)
CREATE TABLE IF NOT EXISTS cached_customers (
    customer_id INTEGER PRIMARY KEY,
    rfid_uid TEXT COLLATE NOCASE,                       -- Case-insensitive RFID UID
    login_id TEXT NOT NULL UNIQUE COLLATE NOCASE,       -- Real Employee ID (EMP1042 / ISRO-5421)
    disp_name TEXT NOT NULL,
    ctype_code TEXT NOT NULL,            -- 'REG', 'CONTEMP', 'VIS', 'PRM'
    ctype_name TEXT DEFAULT 'Employee'
);
CREATE INDEX IF NOT EXISTS ix_cust_rfid ON cached_customers(rfid_uid COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS ix_cust_login ON cached_customers(login_id COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS cached_eligibility (
    customer_id INTEGER PRIMARY KEY,
    valid_from TEXT NOT NULL,
    valid_until TEXT NOT NULL
);

-- 2. Cached Contract & Visitor Wallets (For Local View & Validation)
CREATE TABLE IF NOT EXISTS cached_wallets (
    customer_id INTEGER PRIMARY KEY,
    balance REAL NOT NULL DEFAULT 0.00,
    status_id INTEGER DEFAULT 10,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 3. Upcoming Published Service Slots (Tomorrow & Future Dates)
CREATE TABLE IF NOT EXISTS cached_day_slots (
    day_slot_id INTEGER PRIMARY KEY,
    canteen_id INTEGER NOT NULL DEFAULT 1,
    service_id INTEGER NOT NULL,
    service_name TEXT NOT NULL,
    serv_date TEXT NOT NULL,       -- 'YYYY-MM-DD'
    start_time TEXT NOT NULL,      -- 'HH:MM'
    end_time TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_slots_date ON cached_day_slots(serv_date);
CREATE INDEX IF NOT EXISTS ix_slots_canteen ON cached_day_slots(canteen_id);

-- 4. Kiosk-Enabled Dishes for Pre-booking
CREATE TABLE IF NOT EXISTS cached_menu_items (
    day_menu_id INTEGER PRIMARY KEY,
    day_slot_id INTEGER NOT NULL,
    menu_item_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    rate REAL NOT NULL,
    is_base INTEGER DEFAULT 0,
    is_special INTEGER DEFAULT 0,
    max_qty INTEGER DEFAULT 1,
    book_until TEXT,
    FOREIGN KEY(day_slot_id) REFERENCES cached_day_slots(day_slot_id)
);
CREATE INDEX IF NOT EXISTS ix_menu_slot ON cached_menu_items(day_slot_id);

-- 4b. Customer-Type Tier Pricing for Kiosk-Enabled Dishes
CREATE TABLE IF NOT EXISTS cached_item_prices (
    day_menu_id INTEGER NOT NULL,
    menu_item_id INTEGER NOT NULL,
    ctype_code TEXT NOT NULL COLLATE NOCASE,
    price REAL NOT NULL DEFAULT 0.00,
    PRIMARY KEY (day_menu_id, ctype_code)
);
CREATE INDEX IF NOT EXISTS ix_item_prices_ctype ON cached_item_prices(day_menu_id, ctype_code COLLATE NOCASE);

-- 5. Active Pre-bookings (Prevents double-booking same slot offline)
CREATE TABLE IF NOT EXISTS cached_active_prebookings (
    customer_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL,
    serv_date TEXT NOT NULL,
    book_id INTEGER,
    token_no TEXT,
    PRIMARY KEY(customer_id, service_id, serv_date)
);

-- 6. Deprecate local_token_seq (Queue tokens removed for pre-booking)
DROP TABLE IF EXISTS local_token_seq;

-- 7. Outbox (FIFO Queue for Central Sync)
CREATE TABLE IF NOT EXISTS outbox_bookings (
    offline_uuid TEXT PRIMARY KEY,
    kiosk_code TEXT NOT NULL,        -- 'K1'
    token_no TEXT,                   -- NULLABLE (tokens deprecated)
    customer_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL,
    serv_date TEXT NOT NULL,
    items_json TEXT NOT NULL,        -- JSON string of [{ dayMenuId, menuItemId, qty, rate }]
    total_amount REAL NOT NULL,
    payment_method TEXT NOT NULL,    -- 'OFFICIAL' | 'WALLET'
    created_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'PENDING', -- 'PENDING', 'SYNCING', 'SYNCED', 'REJECTED', 'RETRYABLE_ERROR'
    retry_count INTEGER DEFAULT 0,
    next_attempt_at INTEGER DEFAULT 0,
    synced_at TEXT,
    sync_error TEXT
);
CREATE INDEX IF NOT EXISTS ix_outbox_status_created ON outbox_bookings(sync_status, created_at);

-- 8. System Meta (Stores last master sync timestamp for HTTP 304 protocol)
CREATE TABLE IF NOT EXISTS system_meta (
    meta_key TEXT PRIMARY KEY,
    meta_value TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 9. Today's Canteen Serving Manifest (Downlinked from Central)
CREATE TABLE IF NOT EXISTS cached_today_bookings (
    book_id INTEGER PRIMARY KEY,
    book_no TEXT NOT NULL COLLATE NOCASE,
    serv_date TEXT NOT NULL DEFAULT '',
    customer_id INTEGER NOT NULL,
    login_id TEXT NOT NULL COLLATE NOCASE,
    rfid_uid TEXT COLLATE NOCASE,
    disp_name TEXT NOT NULL,
    ctype_code TEXT NOT NULL,            -- 'PRM', 'CNT', 'VIS'
    service_id INTEGER NOT NULL,
    day_slot_id INTEGER NOT NULL,
    slot_name TEXT NOT NULL,
    status_code TEXT DEFAULT 'CRT',      -- 'CRT' (Created) or 'SRV' (Served)
    served_by INTEGER,
    served_on TEXT,
    total_amount REAL DEFAULT 0.00
);
CREATE INDEX IF NOT EXISTS ix_srv_date ON cached_today_bookings(serv_date);
CREATE INDEX IF NOT EXISTS ix_srv_rfid ON cached_today_bookings(rfid_uid COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS ix_srv_login ON cached_today_bookings(login_id COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS ix_srv_bookno ON cached_today_bookings(book_no COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS ix_srv_rfid_status ON cached_today_bookings(rfid_uid COLLATE NOCASE, status_code);
CREATE INDEX IF NOT EXISTS ix_srv_login_status ON cached_today_bookings(login_id COLLATE NOCASE, status_code);

-- 10. Line Items for Today's Bookings
CREATE TABLE IF NOT EXISTS cached_today_bookitems (
    book_item_id INTEGER PRIMARY KEY,
    book_id INTEGER NOT NULL,
    menu_item_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    qty INTEGER NOT NULL DEFAULT 1,
    rate REAL NOT NULL DEFAULT 0.00,
    FOREIGN KEY(book_id) REFERENCES cached_today_bookings(book_id)
);

-- 11. Outbox Queue for Serving Events (Push to Central when Online)
CREATE TABLE IF NOT EXISTS outbox_serving_events (
    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_uuid TEXT NOT NULL UNIQUE,     -- UUIDv4 for idempotency
    next_attempt_at INTEGER DEFAULT 0,
    retry_count INTEGER DEFAULT 0,
    event_type TEXT NOT NULL,            -- 'SERVE', 'CANCEL', 'WALKIN_SERVE'
    payload_json TEXT NOT NULL,          -- Full event payload
    created_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'PENDING',  -- 'PENDING', 'SYNCING', 'SYNCED', 'ERROR'
    synced_at TEXT,
    error_message TEXT
);
CREATE INDEX IF NOT EXISTS ix_outbox_srv_status ON outbox_serving_events(sync_status);

