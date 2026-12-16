import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import app from "../../../app.js";
import { pool } from "../../../db/connection.js";
import { getAuthHeader } from "../../../test/testHelpers.js";

describe("Identity Module: Security & RBAC Guards", () => {
  it("should reject unauthenticated request to /api/identity/users with HTTP 401", async () => {
    const res = await request(app).get("/api/identity/users");

    expect(res.status).toBe(401);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject non-admin employee (perm1) from /api/identity/users with HTTP 403", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/identity/users")
      .set(authHeader);

    expect(res.status).toBe(403);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject Canteen Manager (mgr1) from /api/identity/users with HTTP 403", async () => {
    const authHeader = await getAuthHeader("mgr1");

    const res = await request(app)
      .get("/api/identity/users")
      .set(authHeader);

    expect(res.status).toBe(403);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject non-admin from /api/identity/roles with HTTP 403", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/identity/roles")
      .set(authHeader);

    expect(res.status).toBe(403);
  });

  it("should reject non-admin from /api/identity/customers with HTTP 403", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/identity/customers")
      .set(authHeader);

    expect(res.status).toBe(403);
  });
});

describe("Identity Module: Read Master Data (Admin Access)", () => {
  it("GET /api/identity/users - should allow System Admin to fetch user list", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .get("/api/identity/users")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA).toBeInstanceOf(Array);
    expect(res.body.DATA.length).toBeGreaterThan(0);

    const loginIds = res.body.DATA.map((u) => u.LOGINID);
    expect(loginIds).toContain("admin");
    expect(loginIds).toContain("P000001");
    expect(loginIds).toContain("mgr1");
  });

  it("GET /api/identity/roles - should allow System Admin to fetch role directory", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .get("/api/identity/roles")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA).toBeInstanceOf(Array);

    const roleCodes = res.body.DATA.map((r) => r.ROLECODE);
    expect(roleCodes).toContain("SYSADM");
  });

  it("GET /api/identity/customers - should allow System Admin to fetch customer eater directory", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .get("/api/identity/customers")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA).toBeInstanceOf(Array);
    expect(res.body.DATA.length).toBeGreaterThan(0);

    const first = res.body.DATA[0];
    expect(first.CUSTOMERID).toBeDefined();
    expect(first.CTYPECODE).toBeDefined();
  });

  it("GET /api/identity/canteen-roles/:userId - should return canteen assignments for a manager", async () => {
    const authHeader = await getAuthHeader("admin");

    // User ID 2 corresponds to mgr1 in seed data
    const res = await request(app)
      .get("/api/identity/canteen-roles/2")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA).toBeInstanceOf(Array);
  });
});

describe("Identity Module: Role Governance & Provisioning (Admin Access)", () => {
  it("POST /api/identity/user-roles - should reject non-admin from assigning system roles with HTTP 403", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .post("/api/identity/user-roles")
      .set(authHeader)
      .send({
        USERID: 10,
        ROLEID: 1,
      });

    expect(res.status).toBe(403);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("POST /api/identity/user-roles - should reject missing required fields with HTTP 400", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .post("/api/identity/user-roles")
      .set(authHeader)
      .send({
        USERID: "not-a-number",
      });

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("POST /api/identity/canteen-roles - should reject non-admin from assigning canteen roles with HTTP 403", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .post("/api/identity/canteen-roles")
      .set(authHeader)
      .send({
        USERID: 10,
        ROLEID: 4,
        CANTEENID: 2,
      });

    expect(res.status).toBe(403);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("POST /api/identity/canteen-roles - should allow System Admin to assign Canteen Staff role with HTTP 201", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .post("/api/identity/canteen-roles")
      .set(authHeader)
      .send({
        USERID: 10,
        ROLEID: 4, // CNTSTF
        CANTEENID: 2,
        ISDEFAULT: 0,
      });

    expect(res.status).toBe(201);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA).toBeInstanceOf(Array);

    const hasAssignedRole = res.body.DATA.some(
      (r) => r.CANTEENID === 2 && (r.ROLECODE === "CNTSTF" || r.ROLEID === 4)
    );
    expect(hasAssignedRole).toBe(true);
  });

  it("GET /api/identity/canteen-roles/:userId - should verify the assigned canteen role is present", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .get("/api/identity/canteen-roles/10")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    const hasAssignedRole = res.body.DATA.some(
      (r) => r.CANTEENID === 2 && (r.ROLECODE === "CNTSTF" || r.ROLEID === 4)
    );
    expect(hasAssignedRole).toBe(true);
  });

  it("DELETE /api/identity/canteen-roles - should allow System Admin to revoke the assigned canteen role with HTTP 200", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .delete("/api/identity/canteen-roles")
      .set(authHeader)
      .send({
        USERID: 10,
        ROLEID: 4,
        CANTEENID: 2,
      });

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);

    const rolesAfter = res.body.DATA || [];
    const stillActive = rolesAfter.some(
      (r) => r.CANTEENID === 2 && (r.ROLECODE === "CNTSTF" || r.ROLEID === 4) && r.ISACTIVE === 1
    );
    expect(stillActive).toBe(false);
  });

  it("POST /api/identity/canteen-roles - should accept ISO UTC VALIDFROM/VALIDUNTIL and convert to MySQL DATETIME", async () => {
    const authHeader = await getAuthHeader("admin");

    const assignRes = await request(app)
      .post("/api/identity/canteen-roles")
      .set(authHeader)
      .send({
        USERID: 10,
        ROLEID: 4,
        CANTEENIDS: [2],
        VALIDFROM: "2026-12-10T09:37:00.000Z",
        VALIDUNTIL: "2027-12-10T09:37:00.000Z",
      });

    expect(assignRes.status).toBe(201);
    expect(assignRes.body.SUCCESS).toBe(true);

    await request(app)
      .delete("/api/identity/canteen-roles")
      .set(authHeader)
      .send({ USERID: 10, ROLEID: 4, CANTEENID: 2 })
      .expect(200);
  });
});

describe("Identity Module: SYSADM Employee Search, Contractor & Visitor Management", () => {
  const createdLogins = [];
  it("13/14 rejects invalid dates and clears only supplied nullable fields", async () => {
    const header=await getAuthHeader("admin");
    const code="Q"+Date.now().toString().slice(-6);
    createdLogins.push(code);
    const body={CONTCODE:code,FULLNAME:"QA Boundary",VENDORNAME:"QA vendor",CONTEND:"2028-02-30"};
    await request(app).post("/api/identity/contract-employees").set(header).send(body).expect(400);
    const response=await request(app).post("/api/identity/contract-employees").set(header).send({...body,CONTEND:"2028-02-29"}).expect(201);
    const id=response.body.DATA.CUSTOMERID;
    await request(app).put("/api/identity/contract-employees/"+id).set(header).send({CONTEND:null}).expect(200);
    const [rows]=await pool.query("SELECT VENDORNAME, CONTEND FROM CMS_CONTEMP WHERE CUSTOMERID=?", [id]);
    expect(rows[0].VENDORNAME).toBe("QA vendor");
    expect(rows[0].CONTEND).toBeNull();
  });

  afterAll(async () => {
    for (const loginId of createdLogins) {
      await pool.query(
        `DELETE FROM CMS_WALLETTRAN WHERE WALLETID IN (
           SELECT W.WALLETID FROM CMS_WALLET W
           JOIN CMS_CUSTOMER C ON C.CUSTOMERID = W.CUSTOMERID
           JOIN CMS_USER U ON U.USERID = C.USERID WHERE U.LOGINID = ?
         )`,
        [loginId]
      );
      await pool.query(
        `DELETE FROM CMS_WALLET WHERE CUSTOMERID IN (
           SELECT C.CUSTOMERID FROM CMS_CUSTOMER C JOIN CMS_USER U ON U.USERID = C.USERID WHERE U.LOGINID = ?
         )`,
        [loginId]
      );
      await pool.query(
        `DELETE FROM CMS_CONTEMP WHERE CUSTOMERID IN (
           SELECT C.CUSTOMERID FROM CMS_CUSTOMER C JOIN CMS_USER U ON U.USERID = C.USERID WHERE U.LOGINID = ?
         )`,
        [loginId]
      );
      await pool.query(
        `DELETE FROM CMS_VISITOR WHERE CUSTOMERID IN (
           SELECT C.CUSTOMERID FROM CMS_CUSTOMER C JOIN CMS_USER U ON U.USERID = C.USERID WHERE U.LOGINID = ?
         )`,
        [loginId]
      );
      await pool.query(
        `DELETE FROM CMS_CUSTOMER WHERE USERID IN (SELECT USERID FROM CMS_USER WHERE LOGINID = ?)`,
        [loginId]
      );
      await pool.query(`DELETE FROM CMS_USER WHERE LOGINID = ?`, [loginId]);
    }
  });

  it("GET /api/identity/employees/search - should allow SYSADM to search cowaa.CMS_VEMP", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .get("/api/identity/employees/search?q=P000001")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(Array.isArray(res.body.DATA)).toBe(true);
    expect(res.body.DATA.some((e) => e.EMPLOYEECODE === "P000001")).toBe(true);
  });

  it("POST /api/identity/contract-employees - should reject CONTCODE not strictly 7 characters", async () => {
    const authHeader = await getAuthHeader("admin");

    const res = await request(app)
      .post("/api/identity/contract-employees")
      .set(authHeader)
      .send({
        CONTCODE: "SHORT",
        FULLNAME: "Bad Contractor",
      });

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("POST/GET/PUT /api/identity/contract-employees - should allow SYSADM to manage contractors", async () => {
    const authHeader = await getAuthHeader("admin");
    const contCode = `CB${Date.now().toString().slice(-5)}`;
    createdLogins.push(contCode);

    const createRes = await request(app)
      .post("/api/identity/contract-employees")
      .set(authHeader)
      .send({
        CONTCODE: contCode,
        FULLNAME: "Contractor Lifecycle",
        VENDORNAME: "Alpha Services",
        DEFAULTCANTEENID: 1,
      });

    expect(createRes.status).toBe(201);
    const customerId = createRes.body.DATA.CUSTOMERID;
    expect(createRes.body.DATA.CONTCODE).toBe(contCode);
    expect(createRes.body.DATA.MUSTCHANGEPWD).toBe(1);

    const listRes = await request(app)
      .get("/api/identity/contract-employees")
      .set(authHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.DATA.some((c) => c.CONTCODE === contCode)).toBe(true);

    const updRes = await request(app)
      .put(`/api/identity/contract-employees/${customerId}`)
      .set(authHeader)
      .send({ VENDORNAME: "Updated Alpha Services", DEFAULTCANTEENID: 2 });
    expect(updRes.status).toBe(200);
    expect(updRes.body.DATA.VENDORNAME).toBe("Updated Alpha Services");
  });

  it("POST/GET/PUT /api/identity/visitors - should allow SYSADM to manage portal visitors", async () => {
    const authHeader = await getAuthHeader("admin");
    const visLogin = `vis_${Date.now().toString().slice(-5)}`;
    createdLogins.push(visLogin);

    const createRes = await request(app)
      .post("/api/identity/visitors")
      .set(authHeader)
      .send({
        LOGINID: visLogin,
        VISNAME: "Guest Scientist",
        VISORG: "IIT Research",
        VISPURPOSE: "Project review",
        VISDATE: "2026-12-15",
        VALIDUNTIL: "2026-12-30",
        DEFAULTCANTEENID: 1,
      });

    expect(createRes.status).toBe(201);
    const customerId = createRes.body.DATA.CUSTOMERID;
    expect(createRes.body.DATA.MUSTCHANGEPWD).toBe(1);

    const listRes = await request(app)
      .get("/api/identity/visitors")
      .set(authHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.DATA.some((v) => v.LOGINID === visLogin)).toBe(true);

    const updRes = await request(app)
      .put(`/api/identity/visitors/${customerId}`)
      .set(authHeader)
      .send({ VISORG: "Updated Institute", DEFAULTCANTEENID: 2 });
    expect(updRes.status).toBe(200);
    expect(updRes.body.DATA.VISORG).toBe("Updated Institute");
  });
});
