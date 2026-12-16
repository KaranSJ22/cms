/**
 * Serving Module SQLite Query Catalog
 * Maps raw SQL queries to semantic, descriptive dictionary keys
 */
export const SERVING_QUERIES = {
  // Look up today's meal booking by RFID UID, Employee Code/Login ID, or Book No
  FIND_TODAY_BOOKING: `
    SELECT * FROM cached_today_bookings
    WHERE serv_date = ?
      AND (rfid_uid = ? OR login_id = ? OR book_no = ?)
      AND status_code='CRT' AND day_slot_id IN (
        SELECT day_slot_id FROM cached_day_slots WHERE canteen_id=? AND (? IS NULL OR day_slot_id=?)
          AND time('now','+5 hours','+30 minutes') BETWEEN time(start_time) AND time(end_time,'+59 seconds')
      ) AND customer_id IN (SELECT customer_id FROM cached_customers)
    ORDER BY CASE WHEN status_code = 'CRT' THEN 0 ELSE 1 END ASC, book_id DESC
    LIMIT 1
  `,

  // Fetch line items and totals for a specific booking from local cache
  GET_BOOKING_ITEMS: `
    SELECT book_item_id AS BOOKITEMID, menu_item_id AS MENUITEMID, item_name AS ITEMNAME,
           qty AS QTY, rate AS RATE, (qty * rate) AS AMOUNT
    FROM cached_today_bookitems
    WHERE book_id = ?
  `,

  // Mark local booking status as served
  MARK_BOOKING_SERVED: `
    UPDATE cached_today_bookings
    SET status_code = 'SRV', served_by = ?, served_on = datetime('now')
    WHERE book_id = ?
  `,

  // Queue offline meal serving event into outbox
  INSERT_SERVING_OUTBOX_EVENT: `
    INSERT INTO outbox_serving_events (event_uuid, event_type, payload_json, created_at, sync_status)
    VALUES (?, 'SERVE', ?, datetime('now'), 'PENDING')
  `,

  // Mark local booking status as cancelled
  MARK_BOOKING_CANCELLED: `
    UPDATE cached_today_bookings
    SET status_code = 'CAN'
    WHERE book_id = ?
  `,

  // Look up today's booking by numeric book_id
  FIND_TODAY_BOOKING_BY_ID: `
    SELECT * FROM cached_today_bookings
    WHERE book_id = ?
    LIMIT 1
  `,

  // Refund local wallet balance for cancelled today booking
  REFUND_WALLET: `
    UPDATE cached_wallets
    SET balance = balance + ?
    WHERE customer_id = ?
  `,

  // Queue offline cancellation event into outbox
  INSERT_CANCEL_OUTBOX_EVENT: `
    INSERT INTO outbox_serving_events (event_uuid, event_type, payload_json, created_at, sync_status)
    VALUES (?, 'CANCEL', ?, datetime('now'), 'PENDING')
  `,

  // Resolve walk-in customer profile and cached wallet balance
  FIND_WALKIN_CUSTOMER_WALLET: `
    SELECT c.*, COALESCE(w.balance, 0.0) AS wallet_balance
    FROM cached_customers c
    LEFT JOIN cached_wallets w ON w.customer_id = c.customer_id
    WHERE c.rfid_uid = ? OR c.login_id = ? OR c.customer_id = ?
    LIMIT 1
  `,

  // Query available meal slot items for counter walk-in
  GET_WALKIN_MENU_ITEMS: `
    SELECT m.*, s.service_id, s.service_name, p.price
    FROM cached_menu_items m
    JOIN cached_day_slots s ON s.day_slot_id = m.day_slot_id
    JOIN cached_item_prices p ON p.day_menu_id=m.day_menu_id AND p.ctype_code=?
    WHERE s.canteen_id=? AND s.serv_date=? AND time('now','+5 hours','+30 minutes') BETWEEN time(s.start_time) AND time(s.end_time,'+59 seconds')
  `,

  // Queue offline walk-in serving event into outbox
  INSERT_WALKIN_OUTBOX_EVENT: `
    INSERT INTO outbox_serving_events (event_uuid, event_type, payload_json, created_at, sync_status)
    VALUES (?, 'WALKIN_SERVE', ?, datetime('now'), 'PENDING')
  `,
};
