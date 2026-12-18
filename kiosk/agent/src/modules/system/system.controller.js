import * as SystemService from "./system.service.js";
import * as SyncService from "../sync/sync.service.js";
import { sendSuccess } from "../../common/responses/apiResponse.js";
import { env } from "../../config/env.js";
import { timingSafeEqual } from "node:crypto";
import { recordTrustedRfidTap } from "./rfidTapRegistry.js";

export const getHealthController = async (req, res, next) => {
  try {
    const health = SystemService.getSystemHealth();
    return sendSuccess(res, health, "Kiosk terminal healthy");
  } catch (error) {
    next(error);
  }
};

export const triggerSyncController = async (req, res, next) => {
  try {
    const isForce = req.query.force !== "false";
    const pushResult = await SyncService.pushOutboxBatch();
    const pullResult = await SyncService.pullBootstrapPackage(isForce);
    return sendSuccess(
      res,
      { push: pushResult, pull: pullResult },
      "Manual synchronization completed"
    );
  } catch (error) {
    next(error);
  }
};

const sseClients = new Set();

/**
 * Server-Sent Events (SSE) stream for real-time hardware RFID scans
 */
export const getRfidStreamController = (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }

  // Initial connection acknowledgement
  res.write(`data: ${JSON.stringify({ status: "connected" })}\n\n`);

  sseClients.add(res);

  req.on("close", () => {
    sseClients.delete(res);
  });
};

/**
 * Broadcasts an RFID card tap received from the local driver daemon to all connected browser clients
 */
export const postRfidTapController = (req, res) => {
  const configuredToken = env.RFID_EVENT_TOKEN;
  const suppliedToken = req.get("x-rfid-event-token") || "";
  const configuredBytes = Buffer.from(configuredToken);
  const suppliedBytes = Buffer.from(suppliedToken);
  if (!configuredToken || configuredBytes.length !== suppliedBytes.length || !timingSafeEqual(configuredBytes, suppliedBytes)) {
    return res.status(401).json({ SUCCESS: false, MESSAGE: "RFID event is not authenticated" });
  }

  const { rfidUid } = req.body || {};
  if (typeof rfidUid !== "string" || !/^(?:[0-9A-F]{8}|[0-9A-F]{2}(?::[0-9A-F]{2}){3})$/i.test(rfidUid.trim())) {
    return res.status(400).json({ SUCCESS: false, MESSAGE: "A valid rfidUid is required" });
  }

  const cleanUid = String(rfidUid).trim().toUpperCase();
  recordTrustedRfidTap(cleanUid);
  const payload = JSON.stringify({ rfidUid: cleanUid });

  for (const client of sseClients) {
    client.write(`data: ${payload}\n\n`);
  }

  return sendSuccess(res, { broadcastCount: sseClients.size, rfidUid: cleanUid }, "RFID tap broadcasted");
};

