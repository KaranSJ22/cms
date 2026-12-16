import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import app from "../../../app.js";
import { getAuthHeader } from "../../../test/testHelpers.js";
import { pool } from "../../../db/connection.js";
import { env } from "../../../config/env.js";

describe("Kiosk Device Verification & PC Serving Access Control", () => {
  const SELF_CODE = `KSK-ACCESS-SELF-${Date.now().toString().slice(-4)}`;
  const COUNTER_CODE = `KSK-ACCESS-CNT-${Date.now().toString().slice(-4)}`;
  const SELF_IP = `10.88.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
  const COUNTER_IP = `10.89.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
  const UNREGISTERED_IP = `10.90.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;

  beforeAll(async () => {
    const adminAuth = await getAuthHeader("admin");

    await pool.query("DELETE FROM CMS_KIOSK WHERE DEVICECODE LIKE 'KSK-ACCESS-%'");

    const resSelf = await request(app)
      .post("/api/kiosk/devices")
      .set(adminAuth)
      .send({
        DEVICECODE: SELF_CODE,
        DEVICENAME: "Access Test Self Service Kiosk",
        IPADDRESS: SELF_IP,
        CANTEENID: 1,
        KIOSKTYPE: "EMP_SELF_SERVICE",
      });
    expect(resSelf.status).toBe(201);

    const resCounter = await request(app)
      .post("/api/kiosk/devices")
      .set(adminAuth)
      .send({
        DEVICECODE: COUNTER_CODE,
        DEVICENAME: "Access Test Counter Kiosk",
        IPADDRESS: COUNTER_IP,
        CANTEENID: 1,
        KIOSKTYPE: "STAFF_COUNTER",
      });
    expect(resCounter.status).toBe(201);
  });

  afterAll(async () => {
    await pool.query("DELETE FROM CMS_KIOSK WHERE DEVICECODE LIKE 'KSK-ACCESS-%'");
  });

  describe("Unregistered / PC requests to /api/kiosk/*", () => {
    it("allows /api/kiosk/config and /api/kiosk/system/health for boot handshake & probes", async () => {
      const cfg = await request(app)
        .get("/api/kiosk/config")
        .set("X-Forwarded-For", UNREGISTERED_IP);
      expect(cfg.status).toBe(200);
      expect(cfg.body.DATA.registered).toBe(false);

      const health = await request(app).get("/api/kiosk/system/health");
      expect(health.status).toBe(200);
    });

    it("rejects unregistered IP on self-service, sync, and counter kiosk endpoints with 403", async () => {
      const checks = [
        request(app).post("/api/kiosk/self-service/scan").set("X-Forwarded-For", UNREGISTERED_IP).send({ PIDENTIFIER: "perm1" }),
        request(app).get("/api/kiosk/self-service/services").set("X-Forwarded-For", UNREGISTERED_IP),
        request(app).get("/api/kiosk/bootstrap-package").set("X-Forwarded-For", UNREGISTERED_IP),
        request(app).post("/api/kiosk/sync-offline").set("X-Forwarded-For", UNREGISTERED_IP).send({ items: [] }),
        request(app).post("/api/kiosk/sync-serving").set("X-Forwarded-For", UNREGISTERED_IP).send({ events: [] }),
        request(app).post("/api/kiosk/counter/login").set("X-Forwarded-For", UNREGISTERED_IP).send({ loginId: "staff1", password: "x" }),
        request(app).post("/api/kiosk/counter/serve").set("X-Forwarded-For", UNREGISTERED_IP).send({ bookingId: 1 }),
        request(app).post("/api/kiosk/counter/cancel").set("X-Forwarded-For", UNREGISTERED_IP).send({ bookingId: 1 }),
        request(app).post("/api/kiosk/counter/walkin/serve").set("X-Forwarded-For", UNREGISTERED_IP).send({}),
        request(app).get("/api/kiosk/canteens").set("X-Forwarded-For", UNREGISTERED_IP),
        request(app).get("/api/kiosk/today-slots").set("X-Forwarded-For", UNREGISTERED_IP),
      ];

      const responses = await Promise.all(checks);
      for (const res of responses) {
        expect(res.status).toBe(403);
        expect(res.body.SUCCESS).toBe(false);
      }
    });
  });

  describe("Registered EMP_SELF_SERVICE kiosk IP", () => {
    it("allows self-service & bootstrap endpoints", async () => {
      const servicesRes = await request(app)
        .get("/api/kiosk/self-service/services?canteenId=1")
        .set("X-Forwarded-For", SELF_IP);
      expect(servicesRes.status).toBe(200);

      const bootRes = await request(app)
        .get("/api/kiosk/bootstrap-package?canteenId=1")
        .set("X-Forwarded-For", SELF_IP);
      expect(bootRes.status).toBe(200);
    });

    it("rejects EMP_SELF_SERVICE kiosk from STAFF_COUNTER routes with 403", async () => {
      const res = await request(app)
        .get("/api/kiosk/counter/current-slot")
        .set("X-Forwarded-For", SELF_IP);
      expect(res.status).toBe(403);
    });
  });

  describe("Registered STAFF_COUNTER kiosk IP", () => {
    it("rejects unauthenticated requests to protected /counter/* operational routes with 401", async () => {
      const checks = [
        request(app).get("/api/kiosk/counter/resolve/PB-1").set("X-Forwarded-For", COUNTER_IP),
        request(app).post("/api/kiosk/counter/serve").set("X-Forwarded-For", COUNTER_IP).send({ bookingId: 1 }),
        request(app).post("/api/kiosk/counter/cancel").set("X-Forwarded-For", COUNTER_IP).send({ bookingId: 1 }),
        request(app).get("/api/kiosk/counter/walkin/customer?query=perm1").set("X-Forwarded-For", COUNTER_IP),
        request(app).get("/api/kiosk/counter/walkin/menu?canteenId=1").set("X-Forwarded-For", COUNTER_IP),
        request(app).post("/api/kiosk/counter/walkin/serve").set("X-Forwarded-For", COUNTER_IP).send({}),
      ];

      const responses = await Promise.all(checks);
      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.SUCCESS).toBe(false);
      }
    });

    it("rejects regular employee (perm1) JWT on /counter/serve with 403", async () => {
      const permAuth = await getAuthHeader("perm1");
      const res = await request(app)
        .post("/api/kiosk/counter/serve")
        .set("X-Forwarded-For", COUNTER_IP)
        .set(permAuth)
        .send({ bookingId: 1 });
      expect(res.status).toBe(403);
    });

    it("allows Canteen Assistant (asst1) JWT on /counter/walkin/menu from STAFF_COUNTER kiosk", async () => {
      const asstAuth = await getAuthHeader("asst1");
      const res = await request(app)
        .get("/api/kiosk/counter/walkin/menu?canteenId=1")
        .set("X-Forwarded-For", COUNTER_IP)
        .set(asstAuth);
      expect(res.status).toBe(200);
      expect(res.body.SUCCESS).toBe(true);
    });
  });

  describe("PC Staff Serving Endpoints (/api/bookings/*)", () => {
    it("rejects unauthenticated and employee (perm1) access to /api/bookings/today-slots and /current-slot", async () => {
      const unauth1 = await request(app).get("/api/bookings/today-slots?canteenId=1");
      const unauth2 = await request(app).get("/api/bookings/current-slot?canteenId=1");
      expect(unauth1.status).toBe(401);
      expect(unauth2.status).toBe(401);

      const permAuth = await getAuthHeader("perm1");
      const forb1 = await request(app).get("/api/bookings/today-slots?canteenId=1").set(permAuth);
      const forb2 = await request(app).get("/api/bookings/current-slot?canteenId=1").set(permAuth);
      expect(forb1.status).toBe(403);
      expect(forb2.status).toBe(403);
    });

    it("uses single CMSSERVEBOOK procedure and removes CMSKIOSKSERVEBOOKING", async () => {
      const [routines] =
        env.DB_DIALECT === "sybase"
          ? await pool.query(
              `SELECT name AS ROUTINE_NAME FROM dbo.sysobjects
               WHERE type = 'P'
                 AND name IN ('CMSSERVEBOOK', 'CMSKIOSKSERVEBOOKING')`
            )
          : await pool.query(
              `SELECT ROUTINE_NAME FROM INFORMATION_SCHEMA.ROUTINES
               WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_TYPE = 'PROCEDURE'
                 AND ROUTINE_NAME IN ('CMSSERVEBOOK', 'CMSKIOSKSERVEBOOKING')`
            );
      const names = routines.map((r) => r.ROUTINE_NAME);
      expect(names).toContain("CMSSERVEBOOK");
      expect(names).not.toContain("CMSKIOSKSERVEBOOKING");
    });

    it("allows Canteen Assistant (asst1) to fetch PC serving slots and resolve/serve routes (not blocked by 403)", async () => {
      const asstAuth = await getAuthHeader("asst1");

      const todaySlotsRes = await request(app)
        .get("/api/bookings/today-slots?canteenId=1")
        .set(asstAuth);
      expect(todaySlotsRes.status).toBe(200);
      expect(Array.isArray(todaySlotsRes.body.DATA)).toBe(true);

      const currentSlotRes = await request(app)
        .get("/api/bookings/current-slot?canteenId=1")
        .set(asstAuth);
      expect(currentSlotRes.status).toBe(200);

      // Should pass RBAC (404 NotFound for fake identifier, not 403 Forbidden)
      const resolveRes = await request(app)
        .get("/api/bookings/resolve/NONEXISTENT-99999?canteenId=1")
        .set(asstAuth);
      expect(resolveRes.status).toBe(404);

      // Should pass RBAC on serve route (404/400 from SP for fake bookingId, not 403 Forbidden)
      const serveRes = await request(app)
        .patch("/api/bookings/999999/serve")
        .set(asstAuth)
        .send({});
      expect([400, 404]).toContain(serveRes.status);
    });
  });
});
