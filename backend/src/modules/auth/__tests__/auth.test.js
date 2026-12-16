import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import app from "../../../app.js";
import { pool } from "../../../db/connection.js";
import { TEST_USERS, getAuthHeader } from "../../../test/testHelpers.js";
import { encryptToken } from "../../../utils/ssoCrypto.js";

describe("Health Check Endpoints", () => {
  it("GET /health - should return 200 and server running message", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.MESSAGE).toMatch(/running/i);
    expect(res.body.ENVIRONMENT).toBeDefined();
  });

  it("GET /health/db - should return 200 and verify database connection", async () => {
    const res = await request(app).get("/health/db");

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA?.RESULT).toBe(1);
  });
});

describe("Auth Module: Strict Local Login vs SSO Flows", () => {
  const createdTempLogins = [];

  afterAll(async () => {
    for (const loginId of createdTempLogins) {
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
        `DELETE FROM CMS_PERMEMP WHERE CUSTOMERID IN (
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
        `DELETE FROM CMS_CUSTOMER WHERE USERID IN (SELECT USERID FROM CMS_USER WHERE LOGINID = ?)`,
        [loginId]
      );
      await pool.query(`DELETE FROM CMS_USER WHERE LOGINID = ?`, [loginId]);
    }
  });

  it("should allow Contract Employee (C000001) to log in with password and return JWT token", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: TEST_USERS.CONTRACT.LOGINID,
        PASSWORD: TEST_USERS.CONTRACT.PASSWORD,
      });

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.MESSAGE).toMatch(/login successful/i);
    expect(res.body.DATA?.TOKEN).toBeTypeOf("string");
    expect(res.body.DATA?.USER?.LOGINID).toBe("C000001");
    expect(res.body.DATA?.CUSTOMER?.CTYPECODE).toBe("CNT");
  });

  it("should reject Permanent Employee (P000001) from password login (/api/auth/login) with HTTP 403", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: TEST_USERS.PERMANENT.LOGINID,
        PASSWORD: "AnyPassword123",
      });

    expect(res.status).toBe(403);
    expect(res.body.SUCCESS).toBe(false);
    expect(res.body.MESSAGE).toMatch(/sso/i);
  });

  it("should authenticate registered Permanent Employee (P000001) via POST /api/auth/sso", async () => {
    const res = await request(app)
      .post("/api/auth/sso")
      .send({ token: encryptToken("P000001") });

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA?.TOKEN).toBeTypeOf("string");
    expect(res.body.DATA?.USER?.LOGINID).toBe("P000001");
    expect(res.body.DATA?.USER?.AUTHPROV).toBe("SSO");
    expect(res.body.DATA?.CUSTOMER?.CTYPECODE).toBe("PRM");
  });

  it("should reject Contract Employee (C000001) from SSO login (/api/auth/sso)", async () => {
    const res = await request(app)
      .post("/api/auth/sso")
      .send({ token: encryptToken("C000001") });

    expect([401, 403]).toContain(res.status);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should prompt first-time SSO registration for unregistered HR employee P000008 and complete via POST /api/auth/register", async () => {
    createdTempLogins.push("P000008");

    const ssoRes = await request(app)
      .post("/api/auth/sso")
      .send({ token: encryptToken("P000008") });

    expect(ssoRes.status).toBe(200);
    expect(ssoRes.body.SUCCESS).toBe(true);
    expect(ssoRes.body.DATA?.REGISTRATION_REQUIRED).toBe(true);
    expect(ssoRes.body.DATA?.REGISTRATION_TOKEN).toBeTypeOf("string");
    expect(ssoRes.body.DATA?.EMPLOYEE?.EMPCODE).toBe("P000008");

    const regRes = await request(app)
      .post("/api/auth/register")
      .set("Authorization", `Bearer ${ssoRes.body.DATA.REGISTRATION_TOKEN}`)
      .send({ DEFAULTCANTEENID: 1 });

    expect(regRes.status).toBe(201);
    expect(regRes.body.SUCCESS).toBe(true);
    expect(regRes.body.DATA?.TOKEN).toBeTypeOf("string");
    expect(regRes.body.DATA?.USER?.LOGINID).toBe("P000008");
    expect(regRes.body.DATA?.USER?.DEFAULTCANTEENID).toBe(1);
    expect(regRes.body.DATA?.CUSTOMER?.CTYPECODE).toBe("PRM");
  });

  it("should enforce forced first-login password change for SYSADM-created contractor until POST /api/auth/change-password", async () => {
    const adminAuth = await getAuthHeader("admin");
    const tempCode = `CA${Date.now().toString().slice(-5)}`;
    createdTempLogins.push(tempCode);

    const createRes = await request(app)
      .post("/api/identity/contract-employees")
      .set(adminAuth)
      .send({
        CONTCODE: tempCode,
        FULLNAME: "First Login Temp Contractor",
        VENDORNAME: "Temp Vendor",
        DEFAULTCANTEENID: 1,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.DATA?.MUSTCHANGEPWD).toBe(1);

    const firstLoginRes = await request(app)
      .post("/api/auth/login")
      .send({ LOGINID: tempCode, PASSWORD: process.env.DEFAULT_TEMP_PASSWORD || "Welcome@123" });

    expect(firstLoginRes.status).toBe(200);
    expect(firstLoginRes.body.DATA?.MUSTCHANGEPWD).toBe(true);

    const blockedRes = await request(app)
      .get("/api/common/status")
      .set("Authorization", `Bearer ${firstLoginRes.body.DATA.TOKEN}`);
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.PASSWORD_CHANGE_REQUIRED).toBe(true);

    const chgRes = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${firstLoginRes.body.DATA.TOKEN}`)
      .send({
        CURRENT_PASSWORD: process.env.DEFAULT_TEMP_PASSWORD || "Welcome@123",
        NEW_PASSWORD: "ChangedPass@99",
      });

    expect(chgRes.status).toBe(200);
    expect(chgRes.body.DATA?.MUSTCHANGEPWD).toBe(false);

    const allowedRes = await request(app)
      .get("/api/common/status")
      .set("Authorization", `Bearer ${chgRes.body.DATA.TOKEN}`);
    expect(allowedRes.status).toBe(200);
  });

  it("POST /api/auth/reset-password should return 501 placeholder until client SP contract is configured", async () => {
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({});

    expect(res.status).toBe(501);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should successfully log in a Canteen Manager with CANTEENROLES", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: TEST_USERS.MANAGER.LOGINID,
        PASSWORD: TEST_USERS.MANAGER.PASSWORD,
      });

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA?.TOKEN).toBeTypeOf("string");

    const user = res.body.DATA?.USER;
    expect(user.LOGINID).toBe("mgr1");
    expect(user.CANTEENROLES).toBeInstanceOf(Array);
  });

  it("should reject an invalid password with HTTP 401 for local users", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: "C000001",
        PASSWORD: "IncorrectPassword123!",
      });

    expect(res.status).toBe(401);
    expect(res.body.SUCCESS).toBe(false);
    expect(res.body.MESSAGE).toMatch(/invalid login id or password/i);
  });

  it("should reject a non-existent login ID with HTTP 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: "non_existent_user_9999",
        PASSWORD: "Password@123",
      });

    expect(res.status).toBe(401);
    expect(res.body.SUCCESS).toBe(false);
    expect(res.body.MESSAGE).toMatch(/invalid login id or password/i);
  });

  it("should reject empty LOGINID with HTTP 400 validation error", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: "",
        PASSWORD: "admin123",
      });

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject missing PASSWORD with HTTP 400 validation error", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        LOGINID: "perm1",
      });

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });
});

describe("Auth Module: GET /api/me (Protected Route)", () => {
  it("should reject request when Authorization header is missing with HTTP 401", async () => {
    const res = await request(app).get("/api/me");

    expect(res.status).toBe(401);
    expect(res.body.SUCCESS).toBe(false);
    expect(res.body.MESSAGE).toMatch(/token missing/i);
  });

  it("should reject request when token is malformed with HTTP 401", async () => {
    const res = await request(app)
      .get("/api/me")
      .set("Authorization", "Bearer invalid.malformed.token");

    expect(res.status).toBe(401);
    expect(res.body.SUCCESS).toBe(false);
    expect(res.body.MESSAGE).toMatch(/invalid or expired token/i);
  });

  it("should return authenticated user profile when valid Bearer token is provided", async () => {
    const authHeader = await getAuthHeader(TEST_USERS.PERMANENT.LOGINID);

    const res = await request(app)
      .get("/api/me")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(res.body.DATA).toBeDefined();
    expect(res.body.DATA.LOGINID).toBe("P000001");
    expect(res.body.DATA.CTYPECODE).toBe("PRM");
  });
});
