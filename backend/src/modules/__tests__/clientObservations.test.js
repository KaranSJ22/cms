import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../app.js";
import { getAuthHeader } from "../../test/testHelpers.js";
import { pool } from "../../db/connection.js";

describe("Client Observations Verification Suite", () => {
  it("Obs 2 & 3: should create canteen without CENTERID and activate a deactivated canteen", async () => {
    const adminAuth = await getAuthHeader("admin");
    const uniqueCode = `CAN-T${Date.now().toString().slice(-4)}`;

    const createRes = await request(app)
      .post("/api/canteens")
      .set(adminAuth)
      .send({
        CANTEENCODE: uniqueCode,
        CANTEENNAME: "Auto Center Canteen",
        LOCATION: "Test Wing",
      });

    expect(createRes.status).toBe(201);
    const createdId = createRes.body.DATA.CANTEENID;
    expect(createdId).toBeDefined();

    const deactRes = await request(app)
      .delete(`/api/canteens/${createdId}`)
      .set(adminAuth);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.DATA.STATUSID).toBe(11);

    const actRes = await request(app)
      .patch(`/api/canteens/${createdId}/activate`)
      .set(adminAuth);
    expect(actRes.status).toBe(200);
    expect(actRes.body.DATA.STATUSID).toBe(10);

    // Clean up: deactivate test canteen
    await request(app).delete(`/api/canteens/${createdId}`).set(adminAuth);
  });

  it("Obs 4-7: should assign multiple canteens for same user & role and list user role summary", async () => {
    const adminAuth = await getAuthHeader("admin");

    const assignRes = await request(app)
      .post("/api/identity/canteen-roles")
      .set(adminAuth)
      .send({
        USERID: 10,
        ROLEID: 4, // CNTSTF
        CANTEENIDS: [1, 2],
        DEFAULTCANTEENID: 1,
      });

    expect(assignRes.status).toBe(201);
    expect(assignRes.body.SUCCESS).toBe(true);

    const summaryRes = await request(app)
      .get("/api/identity/users/10/roles")
      .set(adminAuth);

    expect(summaryRes.status).toBe(200);
    const assignedCids = summaryRes.body.DATA.CANTEENROLES.filter(
      (r) => r.ROLEID === 4
    ).map((r) => r.CANTEENID);
    expect(assignedCids).toEqual(expect.arrayContaining([1, 2]));

    // Clean up
    for (const cid of [1, 2]) {
      await request(app)
        .delete("/api/identity/canteen-roles")
        .set(adminAuth)
        .send({ USERID: 10, ROLEID: 4, CANTEENID: cid });
    }
  });

  it("Obs 8: should store VARCHAR(4) EMPLEVEL codes and allow tier switching", async () => {
    const adminAuth = await getAuthHeader("admin");

    const upsertRes = await request(app)
      .post("/api/official-requests/level-mappings")
      .set(adminAuth)
      .send({ EMPLEVEL: "SB01", APPRLVL: "L1", ISACTIVE: 1 });

    expect(upsertRes.status).toBe(200);
    expect(upsertRes.body.DATA.some((m) => m.EMPLEVEL === "SB01" && m.APPRLVL === "L1")).toBe(true);

    const switchRes = await request(app)
      .post("/api/official-requests/level-mappings")
      .set(adminAuth)
      .send({ EMPLEVEL: "SB01", APPRLVL: "L2", ISACTIVE: 1 });

    expect(switchRes.status).toBe(200);
    expect(switchRes.body.DATA.some((m) => m.EMPLEVEL === "SB01" && m.APPRLVL === "L2")).toBe(true);

    // Restore SB01 -> L1
    await request(app)
      .post("/api/official-requests/level-mappings")
      .set(adminAuth)
      .send({ EMPLEVEL: "SB01", APPRLVL: "L1", ISACTIVE: 1 });
  });

  it("Obs 10: should update personal default canteen without restricting bookings", async () => {
    const permAuth = await getAuthHeader("perm1");

    const updRes = await request(app)
      .put("/api/auth/default-canteen")
      .set(permAuth)
      .send({ CANTEENID: 2 });

    expect(updRes.status).toBe(200);
    expect(updRes.body.DATA.USER.DEFAULTCANTEENID).toBe(2);
    expect(updRes.body.DATA.TOKEN).toBeDefined();

    // Restore to Canteen 1
    await request(app)
      .put("/api/auth/default-canteen")
      .set(permAuth)
      .send({ CANTEENID: 1 });
  });

  it("Obs 11: should generate print booking report for CRT and SRV,NOS modes", async () => {
    const mgrAuth = await getAuthHeader("mgr1");

    const crtRes = await request(app)
      .get("/api/bookings/print-report?canteenId=1&fromDate=2026-01-01&toDate=2026-12-31&statusCodes=CRT")
      .set(mgrAuth);

    expect(crtRes.status).toBe(200);
    expect(crtRes.body.DATA.META).toBeDefined();
    expect(crtRes.body.DATA.META.LOCATION).toBeDefined();
    expect(crtRes.body.DATA.META.STATUSCODES).toBe("CRT");
    expect(Array.isArray(crtRes.body.DATA.ROWS)).toBe(true);

    const srvNosRes = await request(app)
      .get("/api/bookings/print-report?canteenId=1&fromDate=2026-01-01&toDate=2026-12-31&statusCodes=SRV,NOS")
      .set(mgrAuth);

    expect(srvNosRes.status).toBe(200);
    expect(srvNosRes.body.DATA.META.STATUSCODES).toBe("SRV,NOS");
    expect(Array.isArray(srvNosRes.body.DATA.ROWS)).toBe(true);

    // Ensure non-manager employee cannot call print-report
    const permAuth = await getAuthHeader("perm1");
    const forbiddenRes = await request(app)
      .get("/api/bookings/print-report?canteenId=1&fromDate=2026-12-10&toDate=2026-12-10")
      .set(permAuth);
    expect(forbiddenRes.status).toBe(403);
  });
});
