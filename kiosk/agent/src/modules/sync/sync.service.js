import { centralClient } from "./sync.client.js";
import * as SyncRepository from "./sync.repository.js";
import { invalidateMenuCache } from "../kiosk/kiosk.service.js";
import { logger } from "../../utils/logger.js";
import { env } from "../../config/env.js";
import { SYNC_CONFIG } from "../../config/constants.js";
import { getTodayIST } from "../../utils/dateTime.js";

/**
 * Pushes a batch of 25-50 queued outbox bookings to the central server
 */
export const pushOutboxBatch = async () => {
  const chunk = SyncRepository.getPendingOutboxChunk(SYNC_CONFIG.DEFAULT_CHUNK_SIZE);
  if (!chunk.length) return { processedCount: 0 };

  const offlineUuids = chunk.map((c) => c.offline_uuid);
  SyncRepository.markChunkSyncing(offlineUuids);

  try {
    const payload = {
      kioskCode: env.KIOSK_CODE,
      batchId: `BATCH-${env.KIOSK_CODE}-${Date.now()}`,
      items: chunk.map((c) => ({
        offlineUuid: c.offline_uuid,
        tokenNo: c.token_no,
        customerId: c.customer_id,
        serviceId: c.service_id,
        servDate: c.serv_date,
        items: JSON.parse(c.items_json),
        totalAmount: c.total_amount,
        paymentMethod: c.payment_method,
        createdAt: c.created_at,
      })),
    };

    const res = await centralClient.post("/kiosk/sync-offline", payload);
    const results = res.data?.DATA?.results || res.data?.results || [];

    const acknowledged = new Set();
    const terminal = results.filter(item => {
      const id=item.offlineUuid;
      if (!offlineUuids.includes(id) || acknowledged.has(id) || !["SYNCED","REJECTED"].includes(item.status)) return false;
      acknowledged.add(id);
      return true;
    });
    SyncRepository.applyItemizedResults(terminal);
    SyncRepository.markChunkRetryable(offlineUuids.filter(id=>!acknowledged.has(id)), "Awaiting a final acknowledgement");
    logger.info(
      { batchSize: chunk.length, syncedResults: results.length },
      "Successfully synced offline outbox batch to central server"
    );

    return { processedCount: chunk.length, results };
  } catch (error) {
    const errMsg = error.response?.data?.MESSAGE || error.message || "Network sync failure";
    logger.warn({ err: errMsg, batchSize: chunk.length }, "Outbox push failed, marked for backoff retry");
    SyncRepository.markChunkRetryable(offlineUuids, errMsg);
    return { processedCount: 0, error: errMsg };
  }
};

/**
 * Drains queued outbox bookings sequentially (up to maxChunks) to fast-recover from offline backlogs
 */
export const drainOutboxBatch = async (maxChunks = 6) => {
  let totalProcessed = 0;
  let chunkCount = 0;
  while (chunkCount < maxChunks) {
    const res = await pushOutboxBatch();
    if (!res || !res.processedCount || res.processedCount === 0 || res.error) {
      break;
    }
    totalProcessed += res.processedCount;
    chunkCount++;
  }
  return { totalProcessed, chunkCount };
};

/**
 * Drains queued outbox serving events sequentially (up to maxChunks)
 */
export const drainServingEventsBatch = async (maxChunks = 6) => {
  let totalProcessed = 0;
  let chunkCount = 0;
  while (chunkCount < maxChunks) {
    const res = await pushServingEventsBatch();
    if (!res || !res.processedCount || res.processedCount === 0 || res.error) {
      break;
    }
    totalProcessed += res.processedCount;
    chunkCount++;
  }
  return { totalProcessed, chunkCount };
};

/**
 * Pushes a batch of queued outbox serving events to the central server
 */
export const pushServingEventsBatch = async () => {
  const chunk = SyncRepository.getPendingServingEventsChunk(50);
  if (!chunk.length) return { processedCount: 0 };

  const eventUuids = chunk.map((c) => c.event_uuid);
  SyncRepository.markServingEventsSyncing(eventUuids);

  try {
    const payload = {
      kioskCode: env.KIOSK_CODE,
      batchId: `BATCH-SRV-${env.KIOSK_CODE}-${Date.now()}`,
      events: chunk.map((c) => ({
        eventUuid: c.event_uuid,
        eventType: c.event_type,
        payload: JSON.parse(c.payload_json),
        createdAt: c.created_at,
      })),
    };

    const res = await centralClient.post("/kiosk/sync-serving", payload);
    const results = res.data?.DATA?.results || res.data?.results || [];

    const acknowledged = new Set();
    const terminal = results.filter(item => {
      const id=item.eventUuid;
      if (!eventUuids.includes(id) || acknowledged.has(id) || !["SYNCED","REJECTED"].includes(item.status)) return false;
      acknowledged.add(id);
      return true;
    });
    SyncRepository.applyServingSyncResults(terminal);
    SyncRepository.markServingEventsError(eventUuids.filter(id=>!acknowledged.has(id)), "Awaiting a final acknowledgement");
    logger.info(
      { batchSize: chunk.length, syncedResults: results.length },
      "Successfully synced offline serving events outbox batch to central server"
    );

    return { processedCount: chunk.length, results };
  } catch (error) {
    const errMsg = error.response?.data?.MESSAGE || error.message || "Serving events network sync failure";
    logger.warn({ err: errMsg, batchSize: chunk.length }, "Serving events push failed, marked for retry");
    SyncRepository.markServingEventsError(eventUuids, errMsg);
    return { processedCount: 0, error: errMsg };
  }
};

/**
 * Pulls master data snapshot from central server to populate local SQLite cache
 */
export const pullBootstrapPackage = async (force = false) => {
  try {
    const today = getTodayIST();
    const lastSync = SyncRepository.getMeta("last_master_sync_at");
    const lastSyncDate = SyncRepository.getMeta("last_master_sync_date");
    const dateRolledOver = lastSyncDate !== today;
    const params = {
      kioskCode: env.KIOSK_CODE,
      canteenId: env.CANTEEN_ID,
    };
    if (force || dateRolledOver) {
      params.force = "true";
    } else if (lastSync) {
      params.since = lastSync;
    }

    const localVersion = SyncRepository.localChangeCount();
    const res = await centralClient.get("/kiosk/bootstrap-package", {
      params,
      validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
    });

    if (res.status === 304) {
      SyncRepository.setMeta("last_master_sync_verified_at", new Date().toISOString());
      logger.debug("Master data unchanged (HTTP 304). Skipping SQLite writes.");
      return { success: true, notModified: true };
    }

    if (SyncRepository.localChangeCount() !== localVersion) return { success: false, retry: true };
    const data = res.data?.DATA || res.data || {};
    if (!["customers", "wallets", "daySlots", "menuItems", "itemPrices", "activeBookings", "todayBookings", "todayBookItems"].every(key => Array.isArray(data[key]))) {
      throw new Error("Incomplete bootstrap package");
    }
    SyncRepository.upsertDownlinkSnapshot({
      customers: data.customers || [],
      wallets: data.wallets || [],
      daySlots: data.daySlots || [],
      menuItems: data.menuItems || [],
      itemPrices: data.itemPrices || [],
      activeBookings: data.activeBookings || [],
      todayBookings: data.todayBookings || [],
      todayBookItems: data.todayBookItems || [],
    });

    // Invalidate in-memory hot cache for next day services & menu
    invalidateMenuCache();

    const newLastModified =
      res.headers?.["x-last-modified"] || data.lastModified || data.syncedAt || new Date().toISOString();
    SyncRepository.setMeta("last_master_sync_at", newLastModified);
    SyncRepository.setMeta("last_master_sync_date", today);
    SyncRepository.setMeta("last_master_sync_verified_at", new Date().toISOString());

    logger.info(
      {
        customers: data.customers?.length || 0,
        wallets: data.wallets?.length || 0,
        slots: data.daySlots?.length || 0,
        dishes: data.menuItems?.length || 0,
        activeBookings: data.activeBookings?.length || 0,
        todayServingBookings: data.todayBookings?.length || 0,
      },
      "Downlink bootstrap sync completed successfully"
    );

    return { success: true, notModified: false };
  } catch (error) {
    const errMsg = error.response?.data?.MESSAGE || error.message || "Bootstrap sync failed";
    if (error.response || error.code === "ECONNREFUSED" || error.code === "ENOTFOUND" || error.code === "ETIMEDOUT") {
      logger.warn({ err: errMsg }, "Central server unreachable or rejected downlink pull");
    } else {
      logger.error({ err: errMsg, stack: error.stack }, "Failed to process and store downlink snapshot in SQLite");
    }
    return { success: false, error: errMsg };
  }
};

/**
 * Sends heartbeat telemetry snapshot to central server
 */
export const sendHeartbeatTelemetry = async (telemetryData = {}) => {
  try {
    const pendingCount = SyncRepository.getPendingOutboxCount();
    const payload = {
      KIOSKID: Number(env.KIOSK_ID || 1),
      kioskId: Number(env.KIOSK_ID || 1),
      kioskCode: env.KIOSK_CODE,
      status: "ONLINE",
      outboxPending: pendingCount,
      lastSyncTime: new Date().toISOString(),
      hardware: telemetryData,
    };

    await centralClient.post("/kiosk/heartbeat", payload);
    return { success: true };
  } catch (error) {
    // Suppress chatter if server is down; worker will retry silently
    logger.debug({ err: error.message }, "Heartbeat ping failed");
    return { success: false, error: error.message };
  }
};
