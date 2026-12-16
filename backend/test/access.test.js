import { beforeEach, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../src/config/env.js";
import authRoutes from "../src/modules/auth/auth.routes.js";
import identityRoutes from "../src/modules/identity/identity.routes.js";
import { counterLoginController } from "../src/modules/kiosk/kiosk.controller.js";
import { errorHandler } from "../src/middlewares/error.middleware.js";
import { callSP, withTransaction } from "../src/db/connection.js";

vi.mock("../src/utils/logger.js", () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));
vi.mock("../src/db/connection.js", () => {
  const callSP = vi.fn();
  return { callSP, withConnection: fn => fn({ callSP }), withTransaction: vi.fn(fn => fn({ callSP })) };
});

const app = express();
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/identity", identityRoutes);
app.post("/counter/login", counterLoginController);
app.use(errorHandler);
const admin = jwt.sign({ USERID: 1, SYSTEMROLES: ["SYSADM"] }, env.JWT_SECRET);
const credentials = { LOGINID: "worker", PASSWORD: "Temporary1" };

beforeEach(async () => {
  vi.clearAllMocks();
  const user = { LOGINID: credentials.LOGINID, USERID: 5, AUTHPROV: "LOCAL", MUSTCHANGEPWD: 1,
    PWDHASH: await bcrypt.hash(credentials.PASSWORD, 4) };
  callSP.mockImplementation(async (name, params) => {
    switch (name) {
      case "CMSVALIDATEACCKEY": return { firstRow: { LOGINID: user.LOGINID } };
      case "CMSLOGININFO": return { firstRow: user };
      case "CMSGETACTCANROL": return { firstSet: [{ CANTEENID: 1, ROLECODE: "CNTSTF" }] };
      case "CMSCHANGEPWD":
        user.MUSTCHANGEPWD = 0;
        user.PWDHASH = params[1];
        break;
      case "CMSREGCONT":
      case "CMSREGVIS": return { firstRow: { CUSTOMERID: 2, USERID: 5 } };
      case "CMSGETVIS": return { firstRow: { CUSTOMERID: 2, VISDATE: "2026-12-16" } };
      case "CMSGETCONT": return { firstRow: params[0] === 2 ? { CUSTOMERID: 2 } : null };
    }
    return { firstSet: [] };
  });
});

it("enforces first login, verifies the current password and returns a refreshed session", async () => {
  const res = await request(app).post("/auth/login").send(credentials).expect(200);
  const restricted = res.body.DATA.TOKEN;
  expect(res.body.DATA.USER.MUSTCHANGEPWD).toBe(true);
  const denied = await request(app).get("/identity/users").auth(restricted, { type: "bearer" }).expect(403);
  expect(denied.body.PASSWORD_CHANGE_REQUIRED).toBe(true);

  const change = (token, current, next) => request(app).post("/auth/change-password")
    .auth(token, { type: "bearer" }).send({ CURRENT_PASSWORD: current, NEW_PASSWORD: next });
  await change(restricted, undefined, "Different2").expect(400);
  await change(restricted, "incorrect", "Different2").expect(400);
  await change(restricted, credentials.PASSWORD, credentials.PASSWORD).expect(400);
  const session = await change(restricted, credentials.PASSWORD, "Different2").expect(200);
  expect(session.body.DATA.USER.MUSTCHANGEPWD).toBe(false);
  const token = session.body.DATA.TOKEN;
  const roleDenied = await request(app).get("/identity/users").auth(token, { type: "bearer" }).expect(403);
  expect(roleDenied.body.PASSWORD_CHANGE_REQUIRED).toBeUndefined();
  await change(token, "Different2", "ChangedAgain3").expect(200);
  await change("expired", "Different2", "ChangedAgain3").expect(401);
});

it("keeps reset unavailable without a named contract", async () => {
  await request(app).post("/auth/reset-password").send({ LOGINID: "worker" }).expect(501);
  await request(app).post("/auth/reset-password").send({ PARAMS: ["worker"] }).expect(501);
  expect(callSP).not.toHaveBeenCalled();
});

it.each([{ loginId: "worker", password: credentials.PASSWORD }, { rfidUid: "badge" }])(
  "propagates the first login restriction through counter login", async body => {
    const res = await request(app).post("/counter/login").send(body).expect(200);
    expect(res.body.DATA.mustChangePwd).toBe(true);
    expect(res.body.DATA.user.loginId).toBe("worker");
  }
);

it("checks contractor ownership and performs profile and status writes in one transaction", async () => {
  const put = (id, data) => request(app).put("/identity/contract-employees/" + id)
    .auth(admin, { type: "bearer" }).send(data);
  await put(3, { STATUSCODE: "INACT" }).expect(404);
  expect(callSP.mock.calls.map(([name]) => name)).toEqual(["CMSGETCONT"]);
  vi.clearAllMocks();
  await put(2, { VENDORNAME: "Example", STATUSCODE: "INACT" }).expect(200);
  expect(withTransaction).toHaveBeenCalledTimes(1);
  expect(callSP.mock.calls.map(([name]) => name)).toEqual(["CMSGETCONT", "CMSUPDCONT", "CMSDEACTCUST", "CMSGETCONT"]);
  await put(2, { STATUSCODE: "ACT" }).expect(200);
  expect(callSP).toHaveBeenCalledWith("CMSACTCUST", [2]);
  await put(2, { STATUSCODE: "invalid" }).expect(400);
});

it.each([
  ["contract-employees", { CONTCODE: "C123456", FULLNAME: "Test Contractor" }, "CMSREGCONT", 0, 1],
  ["visitors", { LOGINID: "v01", VISNAME: "Test Visitor", VISDATE: "2026-12-16", VALIDUNTIL: "2026-12-17T16:00" }, "CMSREGVIS", 9, 10],
])("creates %s with the configured temporary password and mandatory change", async (path, body, proc, loginIndex, passwordIndex) => {
  const response = await request(app).post("/identity/" + path).auth(admin, { type: "bearer" }).send(body).expect(201);
  expect(response.body.DATA.MUSTCHANGEPWD).toBe(1);
  expect(response.body.DATA).not.toHaveProperty("PWDHASH");
  const [, params] = callSP.mock.calls.find(([name]) => name === proc);
  expect(params[loginIndex]).toBe(body.CONTCODE || body.LOGINID);
  expect(await bcrypt.compare(env.DEFAULT_TEMP_PASSWORD, params[passwordIndex])).toBe(true);
  expect(params.at(-1)).toBe(1);
});

it("checks visitor validity and passes soft status changes to CMSUPDVIS", async () => {
  const put = data => request(app).put("/identity/visitors/2").auth(admin, { type: "bearer" }).send(data);
  await put({ VALIDUNTIL: "2026-12-15T12:00" }).expect(400);
  for (const STATUSCODE of ["INACT", "ACT"]) {
    await put({ STATUSCODE }).expect(200);
    expect(callSP).toHaveBeenCalledWith("CMSUPDVIS", [2, null, null, null, null, STATUSCODE, null]);
  }
});

it("maps inactive list filters to the Sybase status code", async () => {
  for (const path of ["contract-employees", "visitors"]) {
    await request(app).get("/identity/" + path + "?status=INACT").auth(admin, { type: "bearer" }).expect(200);
  }
  expect(callSP).toHaveBeenCalledWith("CMSLISTCONT", ["DIS", null]);
  expect(callSP).toHaveBeenCalledWith("CMSLISTVIS", ["DIS"]);
});
